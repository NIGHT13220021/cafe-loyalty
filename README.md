# Cafe Rewards: setup

## 1. Supabase
1. Create a project on supabase.com.
2. SQL Editor: run supabase/schema.sql, then supabase/admin.sql.
3. Create each cafe from your PC (needs service_role key in .env):
   npm run cafe -- add "Brew House" brew-house owner@gmail.com
4. Authentication > Sign In / Providers: turn OFF "Allow new users to sign up".
5. Copy Project URL, anon key and service_role key.

## 2. Run on your PC
    copy .env.example .env      (fill in the values)
    npm install
    npm run dev

## 3. Deploy (Vercel)
Push to GitHub, import in Vercel, add all variables from .env.example, Deploy.
Vercel Hobby is for personal / non-commercial use only. Use it for testing;
move to Vercel Pro (or another host) before a paying cafe uses it.

## 4. WhatsApp automation
1. Supabase SQL Editor: run supabase/whatsapp.sql.
2. developers.facebook.com > My Apps > Create app > add WhatsApp.
3. API Setup page: copy the token and Phone number ID; add your own number as a test recipient.
4. WhatsApp Manager > Message templates. Create these (language English):

   welcome_msg (3 variables)
   Hi {{1}}, welcome to {{2}} rewards! Collect {{3}} visits and get a free coffee. Reply STOP to stop messages.

   birthday_wish (2 variables)
   Happy birthday {{1}}! Visit {{2}} this week for a free coffee on us. Reply STOP to stop messages.

   cafe_offer (3 variables)
   Hi {{1}}, today's offer for you: {{2}}. See you at {{3}}! Reply STOP to stop messages.

5. Vercel: add every variable from .env.example, then redeploy.
6. Meta app > WhatsApp > Configuration: Callback URL https://YOUR-APP.vercel.app/api/webhook,
   Verify token = WHATSAPP_VERIFY_TOKEN, subscribe to "messages".
7. Go live: add a real phone number and payment method, and create a permanent
   token with a System User (the test token expires quickly).

/api routes do not run with "npm run dev". Test them on the deployed site.

## Daily use
Login > Download QR > print it for tables. Customers scan and register.
On each paid visit, staff searches the phone number and taps "+1 stamp".
