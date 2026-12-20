# GLOX TOPUP — অটো ডিপোজিট (SMS ম্যাচিং) সেটআপ গাইড

এই ফিচারটি চালু করলে আপনার অ্যান্ড্রয়েড মোবাইলে আসা **bKash / Nagad / Rocket** পেমেন্ট রিসিভড SMS স্বয়ংক্রিয়ভাবে সার্ভারে যাবে এবং কাস্টমারের পেন্ডিং ডিপোজিটের **TrxID + সঠিক এমাউন্ট + মেথড** মিলিয়ে সাথে সাথে ওয়ালেটে ব্যালেন্স যোগ করে দেবে। কোনো কিছু অমিল থাকলে বা সীমার বেশি হলে ডিপোজিট পেন্ডিং থাকবে এবং অ্যাডমিন ম্যানুয়ালি যাচাই করবেন।

---

## ১) Firebase Service Account JSON যোগ করা (`FIREBASE_SERVICE_ACCOUNT_JSON`)
> দ্রষ্টব্য: সার্ভার-সাইড `firebase-admin` দিয়ে Firestore লেখালেখি করার জন্য আপনার নিজের মালিকানাধীন (অথবা Cloud Billing যুক্ত আপগ্রেডেড) Firebase প্রজেক্ট প্রয়োজন। এটি সেট করা না থাকলে অটো ডিপোজিট নিরাপদভাবে বন্ধ থাকবে (`/api/sms-webhook` HTTP 503 রিটার্ন করবে) এবং বাকি অ্যাপ ও ম্যানুয়াল অনুমোদন স্বাভাবিকভাবেই চলবে।

1. [Firebase Console](https://console.firebase.google.com/) খুলে আপনার প্রজেক্টে যান।
2. **Project settings** (গিয়ার আইকন) → **Service accounts** ট্যাবে যান।
3. **Generate new private key** বাটনে ক্লিক করে JSON ফাইলটি ডাউনলোড করুন।
4. JSON ফাইলটির সম্পূর্ণ টেক্সট কপি করে আপনার হোস্টিং-এর Environment Variables / Secrets-এ `FIREBASE_SERVICE_ACCOUNT_JSON` নামে এক লাইনে পেস্ট করুন।
   - কখনো এই ফাইলটি GitHub বা ফ্রন্টএন্ড কোডে রাখবেন না।

---

## ২) সিক্রেট ওয়েবহুক কী তৈরি করা (`SMS_WEBHOOK_SECRET`)
যেকোনো টার্মিনালে নিচের কমান্ড চালিয়ে একটি বড় র‍্যান্ডম সিক্রেট তৈরি করুন:

```bash
openssl rand -hex 32
```

তৈরি হওয়া স্ট্রিংটি হোস্টিং-এর Environment Variables / Secrets-এ `SMS_WEBHOOK_SECRET` নামে সেট করুন। এটি কখনো কারো সাথে শেয়ার করবেন না এবং অ্যাডমিন প্যানেলের UI-তেও এটি দেখানো হয় না।

---

## ৩) Android মোবাইলে SMS Forwarder অ্যাপ সেটআপ
প্লে স্টোর বা বিশ্বস্ত সোর্স থেকে URL-এ HTTP POST করতে পারে এমন একটি ফ্রি SMS Forwarder অ্যাপ ইনস্টল করুন এবং নিচের মতো করে কনফিগার করুন:

- **URL:** `https://<আপনার-সাইটের-ডোমেইন>/api/sms-webhook`
- **Method:** `POST`
- **Header:**
  ```
  Content-Type: application/json
  x-webhook-secret: <আপনার_SMS_WEBHOOK_SECRET>
  ```
- **JSON Body:** (অ্যাপের নিজস্ব প্লেসহোল্ডার ব্যবহার করুন, যেমন `%from%` ও `%text%`)
  ```json
  {
    "from": "%from%",
    "text": "%text%"
  }
  ```
- **Sender Filter (শুধু এগুলো ফরোয়ার্ড করুন):** `bKash`, `Nagad`, `16216`
- **জরুরি সেটিংস:**
  - ফোনে অ্যাপটির জন্য **Battery Optimization বন্ধ (Unrestricted)** করে দিন।
  - মোবাইলে সবসময় **Mobile Data / Wi-Fi চালু** রাখুন।

---

## ৪) টেস্ট করার জন্য নমুনা `curl` কমান্ড
একটি ভুয়া bKash SMS পাঠিয়ে সার্ভার পরীক্ষা করতে পারেন:

```bash
curl -X POST "https://<আপনার-সাইটের-ডোমেইন>/api/sms-webhook" \
  -H "Content-Type: application/json" \
  -H "x-webhook-secret: <আপনার_SMS_WEBHOOK_SECRET>" \
  -d '{
    "from": "bKash",
    "text": "You have received Tk 500.00 from 01712345678. Fee Tk 0.00. Balance Tk 1,250.00. TrxID 9K3L2M1P8Q at 19/12/2026 17:20"
  }'
```

সঠিক থাকলে `{ "ok": true, ... }` রেসপন্স পাবেন এবং অ্যাডমিন প্যানেলের **SMS ইনবক্স** ট্যাবে মেসেজটি দেখতে পাবেন।
