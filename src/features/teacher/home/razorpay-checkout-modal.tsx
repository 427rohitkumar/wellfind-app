import type { PlanOrderResponse } from '../onboarding/api';
import * as React from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

const WELLFIND_LOGO_URL = 'https://www.wellfindacademic.com/icon-logo-wellfind-blue.png';

function normalizePhone10(raw?: string | null): string {
  const digits = String(raw ?? '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

function buildRazorpayHtml(
  order: PlanOrderResponse,
  prefill?: { name?: string; contact?: string; email?: string },
) {
  const safeKey = JSON.stringify(order.keyId || '');
  const safeOrderId = JSON.stringify(order.orderId);
  const safeLabel = JSON.stringify(order.label);
  const safeName = JSON.stringify(prefill?.name || 'Teacher');
  const safeContact = JSON.stringify(normalizePhone10(prefill?.contact));
  const rawEmail = String(prefill?.email || '').trim();
  const safeEmail = JSON.stringify(rawEmail && !rawEmail.includes('@phone.') ? rawEmail : '');
  const safeLogo = JSON.stringify(WELLFIND_LOGO_URL);
  const amountPaise = Math.round(order.amountInr * 100);

  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
  <style>
    html, body {
      margin: 0; padding: 0; width: 100%; height: 100%;
      background: #0F172A; color: #F8FAFC;
      font-family: -apple-system, BlinkMacSystemFont, sans-serif;
      display: flex; align-items: center; justify-content: center;
    }
    .msg { text-align: center; padding: 20px; font-size: 14px; color: #CBD5E1; }
  </style>
</head>
<body>
  <div class="msg" id="status">Opening Razorpay Checkout...</div>
  <script>
    function post(obj) {
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify(obj));
      }
    }
    function openCheckout() {
      if (typeof Razorpay === 'undefined') {
        document.getElementById('status').innerText = 'Failed to load Razorpay. Check internet connection.';
        post({ type: 'failed', reason: 'Razorpay SDK failed to load' });
        return;
      }
      var options = {
        key: ${safeKey},
        amount: ${amountPaise},
        currency: 'INR',
        name: 'Wellfind Academic',
        description: ${safeLabel},
        image: ${safeLogo},
        order_id: ${safeOrderId},
        prefill: {
          name: ${safeName},
          contact: ${safeContact},
          email: ${safeEmail}
        },
        theme: { color: '#0D9488' },
        handler: function (response) {
          post({
            type: 'success',
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_signature: response.razorpay_signature
          });
        },
        modal: {
          ondismiss: function () {
            post({ type: 'dismiss' });
          }
        }
      };
      var rzp = new Razorpay(options);
      rzp.on('payment.failed', function (resp) {
        post({
          type: 'failed',
          reason: (resp && resp.error && resp.error.description) || 'Payment failed'
        });
      });
      rzp.open();
    }
    setTimeout(openCheckout, 250);
  </script>
</body>
</html>`;
}

export function RazorpayCheckoutModal({
  order,
  prefillName,
  prefillContact,
  prefillEmail,
  onSuccess,
  onCancel,
  onError,
}: {
  order: PlanOrderResponse | null;
  prefillName?: string;
  prefillContact?: string;
  prefillEmail?: string;
  onSuccess: (payload: { paymentId: string; orderId: string; signature: string }) => void;
  onCancel: () => void;
  onError: (reason: string) => void;
}) {
  if (!order)
    return null;

  const html = buildRazorpayHtml(order, {
    name: prefillName,
    contact: prefillContact,
    email: prefillEmail,
  });

  return (
    <Modal visible transparent={false} animationType="slide" onRequestClose={onCancel}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>
            Pay ₹
            {order.amountInr}
            {' '}
            (Razorpay)
          </Text>
          <Pressable style={styles.cancelBtn} onPress={onCancel}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
        </View>
        <WebView
          source={{ html, baseUrl: 'https://checkout.razorpay.com' }}
          originWhitelist={['*']}
          javaScriptEnabled
          domStorageEnabled
          startInLoadingState
          renderLoading={() => (
            <View style={styles.loader}>
              <ActivityIndicator size="large" color="#35D0BA" />
            </View>
          )}
          onMessage={(e) => {
            try {
              const msg = JSON.parse(e.nativeEvent.data) as {
                type?: string;
                razorpay_payment_id?: string;
                razorpay_order_id?: string;
                razorpay_signature?: string;
                reason?: string;
              };
              if (msg.type === 'success' && msg.razorpay_payment_id && msg.razorpay_signature) {
                onSuccess({
                  paymentId: msg.razorpay_payment_id,
                  orderId: msg.razorpay_order_id || order.orderId,
                  signature: msg.razorpay_signature,
                });
              }
              else if (msg.type === 'dismiss') {
                onCancel();
              }
              else if (msg.type === 'failed') {
                onError(msg.reason || 'Payment failed.');
              }
            }
            catch {
              // ignore malformed message
            }
          }}
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0F172A' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  headerTitle: { color: '#F8FAFC', fontSize: 15, fontWeight: '800' },
  cancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#1E293B',
  },
  cancelText: { color: '#CBD5E1', fontSize: 12.5, fontWeight: '700' },
  loader: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
