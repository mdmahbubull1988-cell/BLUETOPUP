# GLOX TOPUP — সম্পূর্ণ প্রজেক্ট ফাইল গাইড (Master Project Overview)

> **গুরুত্বপূর্ণ নোট:** এই ফাইলটি আপনার পুরো প্রজেক্টের একক রেফারেন্স ডকুমেন্ট। এখানে কোনো গোপন পাসওয়ার্ড বা প্রাইভেট কী রাখা হয়নি।

---

## ১. প্রজেক্ট ও লাইভ লিংক পরিচিতি

- **প্রজেক্ট নাম:** GLOX TOPUP — Instant Gaming Top-Up
- **প্রযুক্তি:** React 19 + Vite 8 + TypeScript + Tailwind CSS v4 + Express (`server.ts`) + Firebase Auth & Firestore + PWA
- **Firebase Project ID:** `knotted-purpose-rt8c4`
- **Firestore Database ID:** `ai-studio-ee266b64-c26c-4b1a-b497-5de1aac16bd6`
- **অনুমোদিত অ্যাডমিন Google ইমেইল:** `mdmahbubull1988@gmail.com`

### গুরুত্বপূর্ণ URL সমূহ
- **লাইভ/শেয়ারড অ্যাপ:** `https://ais-pre-yq6bosavdmiz3jvbvi27r4-423158893931.asia-southeast1.run.app`
- **ডেভেলপমেন্ট প্রিভিউ:** `https://ais-dev-yq6bosavdmiz3jvbvi27r4-423158893931.asia-southeast1.run.app`
- **অ্যাডমিন প্যানেল:** উপরের যেকোনো URL-এর শেষে `/#admin` অথবা `/admin` যোগ করুন
- **অটো-SMS Webhook Endpoint:** `https://ais-pre-yq6bosavdmiz3jvbvi27r4-423158893931.asia-southeast1.run.app/api/sms-webhook`

---

## ২. সম্পূর্ণ ফিচার তালিকা

### কাস্টমার স্টোরফ্রন্ট
- **চিকন স্লাইডার Notice বার:** এক লাইনের মসৃণ, বিরতিহীন ডান-থেকে-বামে চলা নোটিশ স্লাইডার + লাইভ Online/Offline স্ট্যাটাস ও সময়সূচি।
- **হিরো ও ধামাকা প্রোডাক্ট ব্যানার স্লাইডার:** ব্যানারে ধামাকা প্রোডাক্টের ছবি (গ্যালারি আপলোড বা ইমেজ লিংক), সরাসরি প্রোডাক্ট লিংক, গিভঅ্যাওয়ে লিংক অথবা কাস্টম `https://...` ওয়েব লিংক যুক্ত করার সুবিধা। পুরো ব্যানারটি ক্লিকযোগ্য।
- **মোবাইল ও ডেস্কটপ একই লেআউট (Giveaway Arena):** হোমপেজের গিভঅ্যাওয়ে সেকশন মোবাইলেও ঠিক কম্পিউটারের মতোই পাশাপাশি ৩টি কার্ডে প্রদর্শিত হয়।
- **সকল প্রোডাক্ট ও ক্যাটাগরি সার্চ:** নাম, ইংরেজি নাম, SKU বা গেম অনুযায়ী দ্রুত খোঁজার সুবিধা।
- **Free Fire UID লুকআপ ও অর্ডার Escrow সিস্টেম:** অর্ডার পেন্ডিং অবস্থায় টাকা হোল্ডে থাকে, SLA সময়ের মধ্যে ডেলিভারি না হলে অটো মানি-ব্যাক অপশন।
- **Android PWA অ্যাপ ইনস্টল সাপোর্ট:** One-Tap ইনস্টল গাইড ও অফলাইন-সাপোর্টেড সার্ভিস ওয়ার্কার।
- **কাস্টমার রিভিউ, অর্ডার হিস্ট্রি, ওয়ালেট ও উত্তোলন (Withdraw)।**

### গিভঅ্যাওয়ে জোন (নীল-সাদা ও গোল্ডেন থিম)
- **পেজের শুরুতেই প্রাইজ পুল ও লাইভ বিজয়ীদের তালিকা** + চলমান লাইভ উইনার টিকার (রিয়েল Firestore ডাটা)।
- **৩টি উন্নত ও অ্যানিমেটেড গেম (রিয়েল ও ফ্রি ডেমো মোডসহ):**
  1. **লাকি স্পিন (Spin Wheel):** ১৬টি আলো জ্বলা রিম বাল্ব, নড়াচড়া করা গোল্ডেন পয়েন্টার ফ্ল্যাপার ও রিয়েল-টাইম টিক-টিক সাউন্ড।
  2. **মিস্ট্রি বক্স (Mystery Box):** রিবন মোড়ানো ৩টি বক্স, কাঁপিয়ে খোলার অ্যানিমেশন, র‍্যাটল ও পপ সাউন্ড।
  3. **স্ক্র্যাচ কার্ড (Scratch Card):** হাই-DPI গোল্ড-সিলভার ফয়েল ক্যানভাস, ঘষার স্পার্কল সাউন্ড ও প্রগ্রেস বার।
- **উদযাপন:** প্রাইজ জিতলে রঙিন কনফেটি ক্যানভাস বিস্ফোরণ (জ্যাকপটে ডাবল ক্যানন) ও ফ্যানফেয়ার সাউন্ড। `Sound On/Off` বাটন ও `prefers-reduced-motion` সাপোর্ট আছে।

### অ্যাডমিন প্যানেল (`/#admin`)
- **২-স্তরের নিরাপত্তা ভল্ট:** অনুমোদিত Google অ্যাকাউন্ট + পাসওয়ার্ড (৫ বার ভুলে ১০ মিনিট লক, ১২ ঘণ্টার সেশন)।
- **অটো ডিপোজিট (SMS Matching):**
  - bKash, Nagad ও Rocket (`16216`) ইনকামিং SMS পার্স ও ট্রানজেকশনাল ম্যাচিং (TrxID + পরিমাণ + মাধ্যম)।
  - SMS আগে আসুক বা ডিপোজিট আগে আসুক—উভয় ক্ষেত্রেই মিলবে (Trigger A + Trigger B + প্রতি ৬০ সেকেন্ডে সেফটি সুইপ)।
  - অ্যাডমিন সেটিংস থেকে মাস্টার অন/অফ, সর্বোচ্চ অটো লিমিট (ডিফল্ট ৫০,০০০ টাকা), প্রতি মেথড টগল ও Webhook URL কপি।
  - `SMS ইনবক্স` ট্যাবে রিয়েল-টাইম স্ট্যাটাস (`মিলেছে`, `যাচাই দরকার`, `অমিল`, `বাতিল`)।
  - ম্যানুয়াল ডিপোজিট অনুমোদন আগের মতোই অক্ষুণ্ণ।
- **পণ্য, গেম, ধামাকা ব্যানার, অ্যাডস, পেমেন্ট নম্বর, রিভিউ, রিপোর্ট, ইউজার ব্লক/ব্যালেন্স ও স্পিন কনফিগ ম্যানেজমেন্ট।**

---

## ৩. ফোল্ডার ও ফাইল কাঠামো

```text
/
├── server.ts                          # Express ব্যাকএন্ড সার্ভার (Admin Auth, SMS Webhook, Spin Draw, UID Lookup)
├── server/
│   ├── firebaseAdmin.ts               # Firebase Admin SDK ইনিশিয়ালাইজার (env থাকলেই চালু হয়)
│   ├── smsParser.ts                   # bKash/Nagad/Rocket SMS পার্সার (বাংলা সংখ্যা সাপোর্টসহ)
│   ├── smsMatcher.ts                  # ট্রানজেকশনাল SMS ও ডিপোজিট ম্যাচিং ইঞ্জিন
│   └── smsAutoDeposit.test.ts         # ১২টি অটোমেটেড ইউনিট টেস্ট
├── firestore.rules                    # Firestore নিরাপত্তা রুলস (Admin/User/Balance/SMS সুরক্ষা)
├── firebase-blueprint.json            # ডাটাবেস স্কিমা ব্লুপ্রিন্ট
├── firebase-applet-config.json        # Firebase ক্লায়েন্ট কনফিগ
├── firebase.json                      # Firebase Hosting ও Firestore কনফিগ
├── .firebaserc                        # Firebase প্রজেক্ট অ্যালিয়াস
├── .env.example                       # প্রয়োজনীয় সার্ভার এনভায়রনমেন্ট ভেরিয়েবলের তালিকা (সিক্রেট ছাড়া)
├── index.html                         # HTML এন্ট্রি পয়েন্ট ও PWA মেটা
├── vite.config.ts                     # Vite + Tailwind v4 + PWA প্লাগইন কনফিগ
├── package.json                       # স্ক্রিপ্ট ও ডিপেন্ডেন্সি
├── public/                            # PWA আইকন ও স্ট্যাটিক অ্যাসেট
│   ├── icon.svg
│   ├── apple-touch-icon.png
│   ├── pwa-192x192.png
│   ├── pwa-512x512.png
│   └── pwa-maskable-512x512.png
└── src/
    ├── App.tsx                        # মূল অ্যাপ, রাউটিং, Notice স্লাইডার ও Firestore ইন্টিগ্রেশন
    ├── firebase.ts                    # Firebase Client SDK সেটআপ
    ├── index.css                      # Tailwind CSS ও সকল কাস্টম অ্যানিমেশন
    ├── types.ts                       # TypeScript টাইপ সংজ্ঞা
    ├── data/catalog.ts                # ডিফল্ট গেম, ব্যানার, স্পিন ও হেল্পার
    ├── utils/
    │   ├── gameAudio.ts               # Web Audio API সাউন্ড ইঞ্জিন
    │   └── imageUpload.ts             # ইমেজ কম্প্রেশন ও ভ্যালিডেশন
    └── components/
        ├── HomeView.tsx               # হোমপেজ, ব্যানার স্লাইডার ও ৩-কার্ড গিভঅ্যাওয়ে এরিনা
        ├── SpinGiveawayView.tsx       # গিভঅ্যাওয়ে জোন (স্পিন, মিস্ট্রি বক্স, স্ক্র্যাচ কার্ড)
        ├── GiveawayConfetti.tsx       # কনফেটি ক্যানভাস অ্যানিমেশন
        ├── TopUpView.tsx              # টপ-আপ ও অর্ডার পেজ
        ├── AddMoneyView.tsx           # ওয়ালেট ও ডিপোজিট/উত্তোলন পেজ
        ├── HistoryView.tsx            # অর্ডার হিস্ট্রি
        ├── AccountView.tsx            # প্রোফাইল ও পাসওয়ার্ড
        ├── TutorialView.tsx           # কেনার নিয়ম
        ├── AuthSheet.tsx              # লগইন/রেজিস্ট্রেশন শিট
        ├── AdminView.tsx              # মূল অ্যাডমিন ড্যাশবোর্ড
        ├── AdminAuthGate.tsx          # ২-স্তরের অ্যাডমিন ভল্ট
        ├── AdminCatalogManager.tsx    # হোম ব্যানার (ধামাকা প্রোডাক্ট ছবি ও লিংকসহ) ও গেম ম্যানেজার
        ├── AdminAutoDepositSettingsCard.tsx
        ├── AdminSmsInboxPanel.tsx
        ├── AdminSmsAutoMatchPanel.tsx
        ├── AdminSpinPanel.tsx
        ├── AdminProductsPanel.tsx
        ├── AdminPaymentAccountsPanel.tsx
        ├── AdminAdsPanel.tsx
        ├── AdminReviewsPanel.tsx
        ├── AdminReportsPanel.tsx
        ├── AdminUserModals.tsx
        ├── CustomerReviewsSection.tsx
        ├── GameArtwork.tsx
        ├── Product3DCard.tsx
        ├── PWAInstallBanner.tsx
        ├── SupportFab.tsx
        └── ErrorBoundary.tsx
```

---

## ৪. এনভায়রনমেন্ট ভেরিয়েবল (শুধু সার্ভারে সেট করবেন — কখনো GitHub-এ দেবেন না)

```env
FIREBASE_SERVICE_ACCOUNT_JSON=   # Firebase Service Account JSON (এক লাইনের স্ট্রিং)
SMS_WEBHOOK_SECRET=              # শক্তিশালী গোপন কী (Android SMS Forwarder হেডার: x-webhook-secret)
SESSION_SECRET=                  # ১৬+ অক্ষরের র‍্যান্ডম সিক্রেট
ADMIN_USERNAME=                  # (ঐচ্ছিক) এনভায়রনমেন্ট ভিত্তিক অ্যাডমিন নাম
ADMIN_PASSWORD=                  # (ঐচ্ছিক) এনভায়রনমেন্ট ভিত্তিক অ্যাডমিন পাসওয়ার্ড
FREEFIRE_API_KEY=                # (ঐচ্ছিক) লাইভ UID লুকআপ API কী
FREEFIRE_LOOKUP_URL=             # (ঐচ্ছিক) কাস্টম UID লুকআপ URL
FREEFIRE_REGION=bd               # ডিফল্ট সার্ভার রিজিওন
```

---

## ৫. কমান্ড ও টেস্ট তালিকা

```bash
# ডিপেন্ডেন্সি ইনস্টল
npm install

# ডেভেলপমেন্ট সার্ভার চালানো (Frontend + Backend)
npm run dev

# প্রোডাকশন বিল্ড তৈরি (dist/ ফোল্ডার তৈরি হবে)
npm run build

# TypeScript টাইপ চেক
npm run lint

# অটো-SMS পার্সার ও ম্যাচিং ইউনিট টেস্ট (১২/১২ পাস)
npx tsx --test server/smsAutoDeposit.test.ts

# Firestore রুলস সিকিউরিটি চেক
npx eslint firestore.rules
```

---

## ৬. পাবলিশ ও হোস্টিং নির্দেশিকা

### অপশন A: Firebase ফ্রি প্ল্যান (Spark — Static Hosting)
```bash
npm run build
npx firebase deploy --only hosting,firestore:rules
```
- **যা বিনামূল্যে চলবে:** হোমপেজ, ব্যানার, লগইন, অর্ডার, ওয়ালেট, ম্যানুয়াল ডিপোজিট, রিভিউ, হিস্ট্রি, PWA এবং গিভঅ্যাওয়ে ফ্রি ডেমো।
- **সীমাবদ্ধতা:** ফ্রি Firebase Static Hosting-এ `server.ts` চলে না, তাই অটো-SMS Webhook, রিয়েল-মানি স্পিন ড্র এবং ২-স্তরের অ্যাডমিন পাসওয়ার্ড ভল্ট চালাতে নিচের ফুল-স্ট্যাক অপশনটি ব্যবহার করুন।

### অপশন B: ফুল-স্ট্যাক হোস্টিং (সব ফিচার চালু রাখতে)
- GitHub-এ প্রজেক্ট পুশ করে যেকোনো Node.js / Cloud Run / Render / AI Studio Publish প্ল্যাটফর্মে রান করুন এবং উপরের এনভায়রনমেন্ট ভেরিয়েবলগুলো সেট করুন।

---

## ৭. সিকিউরিটি সারসংক্ষেপ
- `smsInbox` কালেকশন কেবল অ্যাডমিন পড়তে পারে; ক্লায়েন্ট থেকে কোনো রাইট সম্ভব নয়।
- কাস্টমার কখনো নিজের ব্যালেন্স বা ডিপোজিট স্ট্যাটাস `approved` করতে পারে না।
- `POST /api/sms-webhook`-এ ৮ KB লিমিট, IP রেট লিমিট (৬০/মিনিট), `timingSafeEqual` সিক্রেট যাচাই ও `<METHOD>_<TRXID>` ডুপ্লিকেট প্রটেকশন রয়েছে।
- `npm audit --omit=dev --audit-level=high`: **0 vulnerabilities**।
