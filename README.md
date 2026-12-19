# Meesho Hisab

Next.js + MongoDB. Roz ke orders, returns, maal aur payment ka hisab, mobile aur computer dono par.

## 1. MongoDB Atlas (free)
1. https://cloud.mongodb.com par account aur free **M0** cluster banayein (region: Mumbai).
2. **Database Access** me ek database user banayein. Password me sirf akshar aur number rakhein.
3. **Network Access** me `0.0.0.0/0` allow karein. Vercel ka IP badalta rehta hai, isliye ye chahiye. Database user ka password isi wajah se lamba rakhein.
4. **Connect > Drivers** se connection string copy karein aur `.net/` ke baad `hisab` likhein:
   `mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/hisab`

## 2. Vercel
```
vercel
vercel env add MONGODB_URI production
vercel env add ADMIN_USERNAME production
vercel env add ADMIN_PASSWORD production
vercel --prod
```
`ADMIN_PASSWORD` kam se kam 8 akshar ka ho. Yahi website ka login hai. Pehli baar website khulte hi admin MongoDB me save ho jata hai (password hash hokar).

## Operator
Admin login karke Settings > **Operator login** me username aur password banayein. Operator (Himansu) `/himansu-login` par mobile se login karega aur use sirf daily entry aur mahine ka hisab dikhega. Operator save ki hui entry badal nahi sakta, sirf admin badal sakta hai.

Profit = (orders − RTO − customer return) × ₹70, usme se customer return ₹175, rating ₹60 aur exchange ₹70 minus. Ye rate `lib/calc.js` ke `MARGIN` aur `CUT` me hain.

Admin menu me **Mahina** kholkar total orders, RTO, customer return, rating aur chhute hue din dekh sakta hai.

## Apne computer par chalana
`.env.example` ko `.env.local` naam se copy karke values bharein, phir `npm install` aur `npm run dev`.

## Password bhool gaye?
Vercel me `ADMIN_PASSWORD` badal kar dobara deploy karein. MongoDB me naya password save ho jayega, hisab waisa hi rahega.

## Purane HTML page ka data
`index.html` wala purana page khol kar Settings > Backup download karein, phir website me Settings > Backup wapas lagayein.
