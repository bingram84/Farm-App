package com.qkfarm.managment;

import android.app.Activity;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryProductDetailsResult;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.function.Consumer;

@CapacitorPlugin(name = "GooglePlayBilling")
public class GooglePlayBillingPlugin extends Plugin {
    private static final String BASIC_MONTHLY_PRODUCT_ID = "qk_basic_monthly";
    private static final String BASIC_QR_MONTHLY_PRODUCT_ID = "qk_basic_qr_monthly";
    private static final String PRO_MONTHLY_PRODUCT_ID = "qk_pro_unlimited_monthly";
    private static final String PRO_YEARLY_PRODUCT_ID = "qk_pro_unlimited_yearly";
    private static final String LIFETIME_PRODUCT_ID = "qk_farm_lifetime_access";
    private static final List<String> SUBSCRIPTION_PRODUCT_IDS = Arrays.asList(
        BASIC_MONTHLY_PRODUCT_ID,
        BASIC_QR_MONTHLY_PRODUCT_ID,
        PRO_MONTHLY_PRODUCT_ID,
        PRO_YEARLY_PRODUCT_ID
    );
    private static final List<String> PLAN_IDS = Arrays.asList(
        "basic-monthly",
        "basic-qr-monthly",
        "pro-unlimited-monthly",
        "pro-unlimited-yearly"
    );

    private final Object connectionLock = new Object();
    private final List<Consumer<Boolean>> connectionCallbacks = new ArrayList<>();
    private BillingClient billingClient;
    private boolean connectionInProgress;
    private PluginCall activePurchaseCall;

    @Override
    public void load() {
        billingClient = BillingClient.newBuilder(getContext())
            .setListener(this::handlePurchasesUpdated)
            .enablePendingPurchases(
                PendingPurchasesParams.newBuilder().enableOneTimeProducts().build()
            )
            .enableAutoServiceReconnection()
            .build();
    }

    @Override
    protected void handleOnDestroy() {
        if (billingClient != null) billingClient.endConnection();
        super.handleOnDestroy();
    }

    @PluginMethod
    public void getProducts(PluginCall call) {
        withBillingConnection(call, (connected) -> {
            if (!connected) return;
            List<QueryProductDetailsParams.Product> products = new ArrayList<>();
            for (String productId : SUBSCRIPTION_PRODUCT_IDS) {
                products.add(QueryProductDetailsParams.Product.newBuilder()
                    .setProductId(productId)
                    .setProductType(BillingClient.ProductType.SUBS)
                    .build());
            }
            QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
                .setProductList(products)
                .build();
            billingClient.queryProductDetailsAsync(params, (result, detailsResult) -> {
                if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                    call.reject("Google Play could not load subscription pricing");
                    return;
                }
                call.resolve(toProductResponse(detailsResult));
            });
        });
    }

    @PluginMethod
    public void purchase(PluginCall call) {
        String productId = call.getString("productId");
        String basePlanId = call.getString("basePlanId");
        String offerToken = call.getString("offerToken");
        String firebaseUid = call.getString("firebaseUid");
        JSObject replacement = call.getObject("replacement");
        String oldProductId = replacement == null ? null : replacement.optString("oldProductId", "");
        String oldPurchaseToken = replacement == null ? null : replacement.optString("oldPurchaseToken", "");
        String replacementMode = replacement == null ? null : replacement.optString("mode", "");
        String expectedProductId = productIdFor(basePlanId);
        String playBasePlanId = playBasePlanIdFor(basePlanId);
        if (expectedProductId == null ||
            !expectedProductId.equals(productId) ||
            playBasePlanId == null ||
            offerToken == null ||
            firebaseUid == null ||
            firebaseUid.isEmpty()) {
            call.reject("A valid subscription, offer, and signed-in account are required");
            return;
        }
        if (replacement != null && (
            !SUBSCRIPTION_PRODUCT_IDS.contains(oldProductId) ||
            oldProductId.equals(productId) ||
            oldPurchaseToken.isEmpty() ||
            !("immediate".equals(replacementMode) || "deferred".equals(replacementMode))
        )) {
            call.reject("A valid existing subscription is required to change plans");
            return;
        }

        withBillingConnection(call, (connected) -> {
            if (!connected) return;
            QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
                .setProductList(Collections.singletonList(
                    QueryProductDetailsParams.Product.newBuilder()
                        .setProductId(productId)
                        .setProductType(BillingClient.ProductType.SUBS)
                        .build()
                ))
                .build();
            billingClient.queryProductDetailsAsync(params, (result, detailsResult) -> {
                if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                    call.reject("Google Play could not load this subscription");
                    return;
                }
                ProductDetails details = findProduct(detailsResult, productId);
                ProductDetails.SubscriptionOfferDetails offer = findBasePlanOffer(details, playBasePlanId);
                if (offer == null || !offer.getOfferToken().equals(offerToken)) {
                    call.reject("This subscription offer is no longer available. Refresh and try again.");
                    return;
                }

                BillingFlowParams.ProductDetailsParams.Builder productParams =
                    BillingFlowParams.ProductDetailsParams.newBuilder()
                        .setProductDetails(details)
                        .setOfferToken(offer.getOfferToken());
                BillingFlowParams.Builder flowParams = BillingFlowParams.newBuilder()
                    .setObfuscatedAccountId(hashAccountId(firebaseUid));
                if (replacement != null) {
                    int mode = "immediate".equals(replacementMode)
                        ? BillingFlowParams.ProductDetailsParams.SubscriptionProductReplacementParams.ReplacementMode.WITH_TIME_PRORATION
                        : BillingFlowParams.ProductDetailsParams.SubscriptionProductReplacementParams.ReplacementMode.DEFERRED;
                    productParams.setSubscriptionProductReplacementParams(
                        BillingFlowParams.ProductDetailsParams.SubscriptionProductReplacementParams.newBuilder()
                            .setOldProductId(oldProductId)
                            .setReplacementMode(mode)
                            .build()
                    );
                    flowParams.setSubscriptionUpdateParams(
                        BillingFlowParams.SubscriptionUpdateParams.newBuilder()
                            .setOldPurchaseToken(oldPurchaseToken)
                            .build()
                    );
                }
                BillingFlowParams billingFlowParams = flowParams
                    .setProductDetailsParamsList(Collections.singletonList(productParams.build()))
                    .build();

                synchronized (connectionLock) {
                    if (activePurchaseCall != null) {
                        call.reject("A Google Play purchase is already in progress");
                        return;
                    }
                    activePurchaseCall = call;
                    call.save();
                }
                Activity activity = getActivity();
                activity.runOnUiThread(() -> {
                    BillingResult launchResult = billingClient.launchBillingFlow(activity, billingFlowParams);
                    if (launchResult.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                        rejectActivePurchase(
                            "Google Play could not start the purchase",
                            String.valueOf(launchResult.getResponseCode())
                        );
                    }
                });
            });
        });
    }

    @PluginMethod
    public void restorePurchases(PluginCall call) {
        withBillingConnection(call, (connected) -> {
            if (!connected) return;
            QueryPurchasesParams params = QueryPurchasesParams.newBuilder()
                .setProductType(BillingClient.ProductType.SUBS)
                .build();
            billingClient.queryPurchasesAsync(params, (result, purchases) -> {
                if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                    call.reject("Google Play could not restore subscriptions");
                    return;
                }
                QueryPurchasesParams inAppParams = QueryPurchasesParams.newBuilder()
                    .setProductType(BillingClient.ProductType.INAPP)
                    .build();
                billingClient.queryPurchasesAsync(inAppParams, (inAppResult, inAppPurchases) -> {
                    if (inAppResult.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                        call.reject("Google Play could not restore lifetime purchases");
                        return;
                    }
                    List<Purchase> allPurchases = new ArrayList<>();
                    if (purchases != null) allPurchases.addAll(purchases);
                    if (inAppPurchases != null) allPurchases.addAll(inAppPurchases);
                    call.resolve(toPurchaseResponse(allPurchases));
                });
            });
        });
    }

    private void withBillingConnection(PluginCall call, Consumer<Boolean> action) {
        if (billingClient == null) {
            call.reject("Google Play Billing is unavailable");
            return;
        }
        if (billingClient.isReady()) {
            action.accept(true);
            return;
        }

        synchronized (connectionLock) {
            connectionCallbacks.add((connected) -> {
                if (!connected) {
                    call.reject("Could not connect to Google Play Billing");
                    return;
                }
                action.accept(true);
            });
            if (connectionInProgress) return;
            connectionInProgress = true;
        }

        billingClient.startConnection(new BillingClientStateListener() {
            @Override
            public void onBillingSetupFinished(BillingResult result) {
                List<Consumer<Boolean>> callbacks;
                synchronized (connectionLock) {
                    connectionInProgress = false;
                    callbacks = new ArrayList<>(connectionCallbacks);
                    connectionCallbacks.clear();
                }
                boolean connected = result.getResponseCode() == BillingClient.BillingResponseCode.OK;
                for (Consumer<Boolean> callback : callbacks) callback.accept(connected);
            }

            @Override
            public void onBillingServiceDisconnected() {
                synchronized (connectionLock) {
                    connectionInProgress = false;
                }
            }
        });
    }

    private JSObject toProductResponse(QueryProductDetailsResult result) {
        JSArray products = new JSArray();
        for (ProductDetails details : result.getProductDetailsList()) {
            if (details.getSubscriptionOfferDetails() == null) continue;
            String planId = planIdFor(details.getProductId());
            if (planId == null) continue;
            String expectedPlayBasePlanId = playBasePlanIdFor(planId);
            for (ProductDetails.SubscriptionOfferDetails offer : details.getSubscriptionOfferDetails()) {
                if (!expectedPlayBasePlanId.equals(offer.getBasePlanId()) || offer.getOfferId() != null) continue;
                List<ProductDetails.PricingPhase> phases =
                    offer.getPricingPhases().getPricingPhaseList();
                if (phases.isEmpty()) continue;
                ProductDetails.PricingPhase recurringPhase = phases.get(phases.size() - 1);
                JSObject product = new JSObject();
                product.put("productId", details.getProductId());
                product.put("basePlanId", planId);
                product.put("title", details.getTitle());
                product.put("description", details.getDescription());
                product.put("formattedPrice", recurringPhase.getFormattedPrice());
                product.put("offerToken", offer.getOfferToken());
                products.put(product);
            }
        }
        JSObject response = new JSObject();
        response.put("products", products);
        return response;
    }

    private ProductDetails findProduct(QueryProductDetailsResult result, String productId) {
        for (ProductDetails details : result.getProductDetailsList()) {
            if (productId.equals(details.getProductId())) return details;
        }
        return null;
    }

    private ProductDetails.SubscriptionOfferDetails findBasePlanOffer(ProductDetails details, String basePlanId) {
        if (details == null || details.getSubscriptionOfferDetails() == null) return null;
        for (ProductDetails.SubscriptionOfferDetails offer : details.getSubscriptionOfferDetails()) {
            if (basePlanId.equals(offer.getBasePlanId()) && offer.getOfferId() == null) {
                return offer;
            }
        }
        return null;
    }

    private String productIdFor(String planId) {
        if ("basic-monthly".equals(planId)) return BASIC_MONTHLY_PRODUCT_ID;
        if ("basic-qr-monthly".equals(planId)) return BASIC_QR_MONTHLY_PRODUCT_ID;
        if ("pro-unlimited-monthly".equals(planId)) return PRO_MONTHLY_PRODUCT_ID;
        if ("pro-unlimited-yearly".equals(planId)) return PRO_YEARLY_PRODUCT_ID;
        return null;
    }

    private String planIdFor(String productId) {
        if (BASIC_MONTHLY_PRODUCT_ID.equals(productId)) return "basic-monthly";
        if (BASIC_QR_MONTHLY_PRODUCT_ID.equals(productId)) return "basic-qr-monthly";
        if (PRO_MONTHLY_PRODUCT_ID.equals(productId)) return "pro-unlimited-monthly";
        if (PRO_YEARLY_PRODUCT_ID.equals(productId)) return "pro-unlimited-yearly";
        return null;
    }

    private String playBasePlanIdFor(String planId) {
        if ("pro-unlimited-yearly".equals(planId)) return "pro-unlimited-yearly";
        return PLAN_IDS.contains(planId) ? "monthly" : null;
    }

    private JSObject toPurchaseResponse(List<Purchase> purchases) {
        JSArray results = new JSArray();
        for (Purchase purchase : purchases) {
            for (String productId : purchase.getProducts()) {
                if (!SUBSCRIPTION_PRODUCT_IDS.contains(productId) &&
                    !LIFETIME_PRODUCT_ID.equals(productId)) continue;
                results.put(toPurchaseObject(productId, purchase));
            }
        }
        JSObject response = new JSObject();
        response.put("purchases", results);
        return response;
    }

    private JSObject toPurchaseObject(String productId, Purchase purchase) {
        JSObject item = new JSObject();
        item.put("productId", productId);
        item.put("purchaseToken", purchase.getPurchaseToken());
        item.put(
            "state",
            purchase.getPurchaseState() == Purchase.PurchaseState.PURCHASED ? "purchased" : "pending"
        );
        return item;
    }

    private void handlePurchasesUpdated(BillingResult result, List<Purchase> purchases) {
        PluginCall call;
        synchronized (connectionLock) {
            call = activePurchaseCall;
            activePurchaseCall = null;
        }
        if (call == null) {
            if (result.getResponseCode() == BillingClient.BillingResponseCode.OK && purchases != null) {
                notifyListeners("purchaseUpdated", toPurchaseResponse(purchases));
            }
            return;
        }
        if (result.getResponseCode() == BillingClient.BillingResponseCode.USER_CANCELED) {
            call.reject("Purchase canceled", "PURCHASE_CANCELED");
        } else if (result.getResponseCode() != BillingClient.BillingResponseCode.OK || purchases == null) {
            call.reject("Google Play purchase failed", String.valueOf(result.getResponseCode()));
        } else {
            call.resolve(toPurchaseResponse(purchases));
        }
    }

    private void rejectActivePurchase(String message, String code) {
        PluginCall call;
        synchronized (connectionLock) {
            call = activePurchaseCall;
            activePurchaseCall = null;
        }
        if (call != null) call.reject(message, code);
    }

    private String hashAccountId(String firebaseUid) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                .digest(firebaseUid.getBytes(StandardCharsets.UTF_8));
            StringBuilder output = new StringBuilder(digest.length * 2);
            for (byte value : digest) output.append(String.format("%02x", value));
            return output.toString();
        } catch (Exception error) {
            throw new IllegalStateException("Could not create an account identifier", error);
        }
    }
}
