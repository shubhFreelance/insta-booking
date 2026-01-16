# 📅 Paid 1:1 Appointment Booking System

A production-grade booking system with Razorpay payments and Cal.com scheduling.

![Booking Flow](https://img.shields.io/badge/Flow-Instagram→Book→Pay→Confirm-blueviolet)
![Status](https://img.shields.io/badge/Status-Production%20Ready-success)

## 🚀 Features

- ✅ Mobile-first design (optimized for Instagram traffic)
- ✅ Step-based booking flow
- ✅ Real-time slot availability from Cal.com
- ✅ Secure Razorpay payment integration
- ✅ Automatic booking creation after payment
- ✅ Webhook support for reliability
- ✅ Beautiful dark theme UI

## 📋 User Journey

```
Instagram → Landing Page → Select Date/Time → Fill Details → Pay → Confirmation + Email
```

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                       FRONTEND                               │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐       │
│  │  index.html  │  │  styles.css  │  │   app.js     │       │
│  └──────────────┘  └──────────────┘  └──────────────┘       │
└────────────────────────────┬────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────┐
│                    VERCEL SERVERLESS                         │
│  ┌────────────────┐  ┌──────────────────┐                   │
│  │  /api/slots    │  │  /api/create-order │                 │
│  └────────────────┘  └──────────────────┘                   │
│  ┌────────────────────┐  ┌──────────────────┐               │
│  │  /api/verify-payment  │  /api/create-booking │           │
│  └────────────────────┘  └──────────────────┘               │
│  ┌────────────────────┐  ┌────────────────────┐             │
│  │  /api/cal-webhook  │  │  /api/razorpay-webhook │         │
│  └────────────────────┘  └────────────────────┘             │
└────────────────────────────┬────────────────────────────────┘
                             │
              ┌──────────────┴──────────────┐
              ▼                              ▼
┌──────────────────────┐        ┌──────────────────────┐
│      RAZORPAY        │        │       CAL.COM        │
│   (Payments)         │        │    (Scheduling)      │
└──────────────────────┘        └──────────────────────┘
```

## 🛠️ Setup

### Prerequisites

- Node.js 18+
- Vercel account
- Razorpay account
- Cal.com account

### 1. Clone & Install

```bash
git clone https://github.com/shubhFreelance/insta-booking.git
cd insta-booking
npm install
```

### 2. Configure Environment Variables

Copy the example env file and fill in your values:

```bash
cp .env.example .env
```

Required variables:

| Variable | Description |
|----------|-------------|
| `RAZORPAY_KEY_ID` | Razorpay API Key (starts with `rzp_`) |
| `RAZORPAY_SECRET` | Razorpay API Secret |
| `RAZORPAY_WEBHOOK_SECRET` | Webhook secret from Razorpay dashboard |
| `CAL_API_KEY` | Cal.com API Key |
| `CAL_EVENT_TYPE_ID` | ID of your Cal.com event type |
| `CAL_WEBHOOK_SECRET` | Webhook secret from Cal.com |

### 3. Configure Cal.com

1. Create a new Event Type for 1:1 calls
2. Get your Event Type ID from the URL
3. Generate an API key at Settings → Developer → API Keys
4. Set up webhooks at Settings → Developer → Webhooks
   - Webhook URL: `https://your-domain.vercel.app/api/cal-webhook`
   - Events: `BOOKING_CREATED`, `BOOKING_CANCELLED`, `BOOKING_RESCHEDULED`

### 4. Configure Razorpay

1. Get API keys from Dashboard → Settings → API Keys
2. Set up webhooks at Dashboard → Webhooks
   - Webhook URL: `https://your-domain.vercel.app/api/razorpay-webhook`
   - Events: `payment.captured`, `payment.failed`, `order.paid`

### 5. Deploy to Vercel

```bash
# Install Vercel CLI
npm install -g vercel

# Login to Vercel
vercel login

# Deploy
vercel --prod

# Add environment variables in Vercel dashboard
```

Or connect your GitHub repo to Vercel for automatic deployments.

## 📁 Project Structure

```
bookings/
├── index.html          # Main landing page
├── styles.css          # Design system & styles
├── app.js              # Frontend application logic
├── api/
│   ├── slots.js            # GET /api/slots
│   ├── create-order.js     # POST /api/create-order
│   ├── verify-payment.js   # POST /api/verify-payment
│   ├── create-booking.js   # POST /api/create-booking
│   ├── cal-webhook.js      # POST /api/cal-webhook
│   └── razorpay-webhook.js # POST /api/razorpay-webhook
├── vercel.json         # Vercel configuration
├── package.json        # Dependencies
├── .env.example        # Environment variables template
└── README.md           # This file
```

## 🔌 API Endpoints

### GET `/api/slots`

Fetch available time slots from Cal.com.

```
GET /api/slots?startDate=2024-01-20&endDate=2024-01-27
```

Response:
```json
{
  "success": true,
  "slots": [
    {
      "date": "2024-01-20",
      "times": ["09:00", "10:00", "14:00", "15:00"]
    }
  ]
}
```

### POST `/api/create-order`

Create a Razorpay order for payment.

```json
{
  "amount": 299900,
  "name": "John Doe",
  "email": "john@example.com",
  "phone": "+919876543210",
  "slot": "2024-01-20T10:00:00"
}
```

### POST `/api/verify-payment`

Verify payment and create Cal.com booking.

```json
{
  "razorpay_order_id": "order_xxx",
  "razorpay_payment_id": "pay_xxx",
  "razorpay_signature": "xxx",
  "bookingDetails": {
    "startTime": "2024-01-20T10:00:00",
    "name": "John Doe",
    "email": "john@example.com",
    "phone": "+919876543210",
    "notes": "Discussion topic..."
  }
}
```

## 🧪 Testing

### Demo Mode

The frontend includes a demo mode for testing without backend:

1. Set `DEMO_MODE: true` in `app.js`
2. Open `index.html` directly in browser
3. Complete the booking flow with mock data

### Local Development

```bash
# Run with Vercel dev (recommended)
npm run dev

# Or serve static files only
npm start
```

### Test Mode Keys

Use Razorpay test mode keys for development:
- Key ID: `rzp_test_xxx`
- Test cards: https://razorpay.com/docs/payments/payments/test-card-details/

## 🔒 Security

- ✅ All API keys stored in environment variables
- ✅ Razorpay signature verification (HMAC-SHA256)
- ✅ Cal.com webhook signature verification
- ✅ No secrets exposed to frontend
- ✅ HTTPS enforced by Vercel

## 🎨 Customization

### Pricing

Update the price in `app.js`:

```javascript
const CONFIG = {
    AMOUNT: 299900,        // Amount in paise
    AMOUNT_DISPLAY: '₹2,999',
    DURATION_MINUTES: 45
};
```

### Styling

The design system uses CSS variables in `styles.css`:

```css
:root {
    --accent-primary: #8a2be2;
    --accent-secondary: #4b0082;
    --bg-dark: #050505;
    /* ... more variables */
}
```

## 📄 License

MIT License - feel free to use for your own projects!

## 🤝 Support

For issues or questions, open a GitHub issue or contact [@5hubh_5hubh_bol](https://instagram.com/5hubh_5hubh_bol).
