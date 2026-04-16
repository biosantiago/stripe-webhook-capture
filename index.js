const express = require('express');
const Stripe = require('stripe');
const app = express();

// 🔑 Configuración desde variables de entorno
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET;

// Middleware para raw body (requerido para verificar firma)
app.post('/webhook/stripe-capture', 
  express.raw({ type: 'application/json' }), 
  async (req, res) => {
    
    const sig = req.headers['stripe-signature'];
    let event;

    // ✅ Verificar firma de Stripe
    try {
      event = stripe.webhooks.constructEvent(req.body, sig, WEBHOOK_SECRET);
    } catch (err) {
      console.error('❌ Firma inválida:', err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    // 🎯 Capturar cuando hay monto disponible
    if (event.type === 'payment_intent.amount_capturable_updated') {
      const pi = event.data.object;
      
      if (pi.status === 'requires_capture' && pi.amount_capturable > 0) {
        try {
          await stripe.paymentIntents.capture(pi.id, {
            idempotency_key: `capture_${pi.id}_${Date.now()}`
          });
          console.log(`✅ Capturado: ${pi.id}`);
        } catch (err) {
          console.error(`⚠️ Error al capturar ${pi.id}:`, err.message);
        }
      }
    }

    res.json({ received: true });
  }
);

// Health check
app.get('/', (req, res) => res.send('Webhook activo ✅'));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🌐 Servidor en puerto ${PORT}`));