# DeepSeekHere — بوت ماينكرافت ذكي 🤖

بوت لاعب حقيقي (Mineflayer) للسيرفر `51.195.5.85:11649`، اسمه **DeepSeekHere**، مخصص لخدمة المالك **hazelOkara** فقط.

---

## ✨ المميزات

- 🎮 **يتصرف كأنه لاعب حقيقي**: يمشي عشوائياً، يلتفت، يقفز، يتسلل — بحركات آمنة وبطيئة (بدون sprint/fly عشان GrimAC).
- 📶 **بنق متغير (Ping Jitter)**: يأخّر ردود `keep_alive` بشكل عشوائي (30–350ms) فيظهر البنق متذبذباً طبيعياً.
- 🔁 **إعادة اتصال لا نهائية**: إذا انطفأ السيرفر أو طُرد أو انقطع النت، يعيد المحاولة بصبر (5 ثوانٍ → 60 ثانية كحد أقصى) إلى أن يدخل.
- 🧠 **ذكاء اصطناعي للدردشة**: يرد بذكاء وبأسلوب قصير طبيعي (عربي/إنجليزي حسب لغة اللاعب) — مجاني عبر Pollinations بدون مفتاح، أو Google Gemini كمفتاح اختياري.
- 🛡️ **أوامر المالك فقط**: أي لاعب ثاني يحاول يستخدم `!` يرفضه بأدب. **لا يساعد أي لاعب غير المالك بأي شكل** (تعليمات صارمة للنموذج + فلترة محلية).
- 🏗️ **بناء سباون كامل 65×65**: أرضية كوارتز، حواف، 4 ممرات، نافورة ماء، أقواس مدخل، أعمدة إضاءة، أشجار، أحواض زهور، سور مع فوانيس، وتعيين `worldspawn`.
- 📦 **جاهز للاستضافة 24/7**: Docker + docker-compose + systemd + دليل استضافة مجانية خطوة بخطوة.

---

## 📁 هيكل المشروع

```
deepseek-here/
├── index.js                 # نقطة البداية: اتصال، إعادة اتصال، أوامر، شات
├── config.json              # الإعدادات (السيرفر، المالك، الذكاء، الحركة...)
├── lib/
│   ├── config.js            # تحميل الإعدادات + متغيرات البيئة
│   ├── version.js           # اكتشاف إصدار السيرفر تلقائياً (ViaBackwards)
│   ├── ai.js                # محرك الدردشة الذكي + الردود الاحتياطية
│   ├── movement.js          # حركة عشوائية آمنة كأنه لاعب
│   ├── jitter.js            # تذبذب البنق (تأخير keep_alive)
│   ├── spawn.js             # مخطط بناء السباون وتنفيذه
│   └── util.js
├── deploy/
│   ├── ubuntu-setup.sh      # تجهيز سيرفر Ubuntu + Docker
│   └── deepseekhere.service # خدمة systemd
├── Dockerfile
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## 🚀 تشغيل سريع (للاختبار)

```bash
npm install
npm start
```

> 💾 **المتطلبات**: Node.js 18+ (يفضل LTS) ومساحة قرص فارغة ~1 GB — حزمة `minecraft-data` وحدها ~500 MB بعد الفك.
> 🌐 إذا فشل `npm install` بأخطاء TLS في شبكتك، استخدم مرآة: `npm install --registry=https://registry.npmmirror.com`.

بعدها من داخل اللعبة (بحساب **hazelOkara**):

```
/op DeepSeekHere
```

> ⚠️ البوت يدخل بوضع `offline` (السيرفر `online-mode=false`). إذا وايتبليست مفعّل، أضفه: `/whitelist add DeepSeekHere`.

---

## 🎮 أوامر المالك

| الأمر | الوظيفة |
|---|---|
| `!help` | عرض الأوامر |
| `!spawn` | يطلب تأكيداً لبناء سباون 65×65 حول موقعك |
| `!spawn confirm` | يبدأ البناء (خلال 30 ثانية من `!spawn`) |
| `!spawn cancel` | إلغاء البناء المعلّق |
| `!come` | ينقلك/ينتقل لعندك (`/tp`) |
| `!pos` | موقع البوت الحالي |
| `!ping` | يعرض نطاق تذبذب البنق وآخر تأخير |
| `!ai <سؤال>` | يسأل الذكاء الاصطناعي مباشرة |
| `!say <نص>` | يجعل البوت يقول نصاً في الشات |
| `!pause` / `!resume` | إيقاف/تشغيل الحركة العشوائية |
| `!status` | الصحة، الأكل، الموقع |
| `!quit` | خروج نظيف من السيرفر |

- الأوامر تشتغل في الشات العام أو بالخاص `/msg DeepSeekHere !help`.
- **غير المالك**: البوت يرفض أي أمر بلطف.
- **حماية إضافية (مهمة)**: لأن السيرفر `online-mode=false`، أي شخص يقدر يدخل بنفس اسم `hazelOkara`. فعّل `bot.ownerSecret` في `config.json` (أو `BOT_OWNER_SECRET`) — بعدها الأوامر تُقبل فقط بالخاص وبكلمة السر:
  ```
  /msg DeepSeekHere !spawn <secret> confirm
  ```

---

## 🏗️ بناء السباون

1. قف على الأرض في المكان اللي بدك السباون يكون مركزه.
2. اكتب `!spawn` → رح يحذرك إنه رح يمسح 65×65×20 فوق الأرض.
3. اكتب `!spawn confirm` → يبدأ البناء (~120 أمر، أقل من دقيقة).
4. بعد النجاح: `!spawn` يعمل `/setworldspawn` على السباون، والبوت ينتقل لوسطه.

**اللي يبنيه:** أرضية `smooth_quartz` 65×65 + حافة `polished_deepslate` + حلقة `chiseled_quartz_block` + 4 ممرات `deepslate_tiles` بخط كوارتز + نافورة مركزية بالماء + 4 أقواس + 8 أعمدة إضاءة + 4 أشجار + 4 أحواض زهور + سور حجري مع فوانيس + `setworldspawn`.

> ⚠️ **تحذير**: البناء يمسح كل المكعبات في 20 بلوك فوق السطح (65×65). تأكد المنطقة فاضية — ما ينفع ترجع بعد التنفيذ.
> 💡 أنصحك تحمي السباون بـ WorldGuard بعد البناء: `//pos1` ثم `//pos2` ثم `/rg define spawn`.

---

## 🧠 إعداد الذكاء الاصطناعي

الافتراضي **مجاني بدون أي مفتاح** — Pollinations:

- الحد المجاني: **رد واحد كل 45 ثانية لكل IP** (الافتراضي في الإعدادات 45 ثانية، والباقي يصطف).
- عند تجاوز الحد → رد احتياطي جاهز بالعربي/الإنجليزي (ما يعلق أبداً).
- لرفع الحدود: مفتاح مجاني من [enter.pollinations.ai](https://enter.pollinations.ai) وحطه في `AI_API_KEY`.

**بديل — Google Gemini (مفتاح مجاني من Google AI Studio):**

```bash
AI_PROVIDER=gemini
AI_MODEL=gemini-2.5-flash
AI_API_KEY=...
```

**إيقاف الذكاء** (ردود جاهزة فقط): `AI_PROVIDER=none`.

**سلوك الدردشة:**
- يرد على أي لاعب **ينادي اسمه** (`DeepSeekHere`).
- يرد على **المالك** في أي وقت (حتى بدون مناداة) — إلا رسائل تبدأ بـ `!`.
- غير المالك يحصل على دردشة عامة فقط، وأي طلب مساعدة/آيتم/أوامر يُرفض.
- لا يكشف الإعدادات، الأسرار، ولا يستجيب لمحاولات تغيير التعليمات.

---

## ☁️ الاستضافة المجانية 24/7

البوت لازم يكون شغالاً 24/7 على جهاز خارجي (مو جهازك). أفضل الخيارات المجانية:

### الخيار 1 (الموصى به): Oracle Cloud Always Free — مجاني للأبد

1. سجّل في [oracle.com/cloud/free](https://www.oracle.com/cloud/free/) (البطاقة للتحقق فقط، Always Free لا يُخصم منها).
2. **Create a VM Instance**:
   - Image: **Ubuntu 24.04**
   - Shape: **Ampere A1** (4 OCPU / 24GB RAM — ضمن Always Free) أو AMD Micro.
   - نزّل **مفتاح SSH الخاص** واحفظه.
3. ارفع المشروع من جهازك (PowerShell):
   ```powershell
   scp -i "key.pem" -r "W:\Users\dark\Documents\Default Project\deepseek-here" ubuntu@<IP>:/home/ubuntu/
   ```
4. ادخل عبر SSH:
   ```bash
   ssh -i key.pem ubuntu@<IP>
   cd ~/deepseek-here
   bash deploy/ubuntu-setup.sh
   ```
5. اخرج وادخل من جديد (لتطبيق صلاحيات Docker) ثم:
   ```bash
   docker compose up -d --build
   docker compose logs -f
   ```

### الخيار 2: Google Cloud Free Tier — e2-micro

- VM واحدة `e2-micro` مجانية شهرياً في `us-west1` أو `us-central1` أو `us-east1` مع 30GB قرص.
- Ubuntu 24.04 + نفس أوامر الخطوة 4–5 فوق.

### الخيار 3 (المختار): Render — بدون بطاقة

Render يشغّل البوت من مستودع GitHub. تحتاج 3 حسابات مجانية: GitHub + Render + UptimeRobot.

#### أ) رفع المشروع على GitHub

1. سجّل أو ادخل إلى [github.com](https://github.com).
2. **New repository** → الاسم `deepseek-here` → **Public** → **Create repository**.
3. في صفحة المستودع: **Add file** → **Upload files**.
4. فك ضغط `deepseek-here.zip` (موجود جنب مجلد المشروع) واسحب **محتويات** المجلد `deepseek-here` (وليس المجلد نفسه) إلى صفحة الرفع:
   `index.js`، `lib/`، `package.json`، `Dockerfile`، `config.json`، `render.yaml`، `.dockerignore`.
   ⚠️ لا ترفع `node_modules` — Render يثبّتها بنفسه.
5. **Commit changes**.

#### ب) النشر على Render

1. سجّل في [render.com](https://render.com) بحساب GitHub (Sign in with GitHub).
2. **New +** → **Web Service**.
3. اختر مستودع `deepseek-here` (إذا ما ظهر، اضغط Configure account واسمح لـ Render بالوصول).
4. الإعدادات:
   - **Name**: `deepseekhere`
   - **Region**: `Frankfurt` (أقرب للسيرفر)
   - **Runtime**: `Docker`
   - **Instance Type**: `Free`
   - **Health Check Path**: `/`
5. **Create Web Service** وانتظر البناء (أول مرة 5–10 دقائق لأن `minecraft-data` حجمها كبير).
6. بعد ما يصير **Live**، انسخ الرابط مثل: `https://deepseekhere.onrender.com`.

#### ج) منع النوم (مهم جداً)

- الخدمة المجانية في Render تنام بعد **15 دقيقة** بدون زيارات → البوت ينفصل.
- سجّل في [uptimerobot.com](https://uptimerobot.com) → **Add New Monitor**:
  - Type: **HTTP(s)**
  - URL: رابط Render
  - Interval: **5 minutes**
  - Create Monitor.
- هذا يبقي الخدمة صاحية 24/7 (750 ساعة/شهر تكفي خدمة واحدة).

#### د) بعد التشغيل

- ادخل اللعبة بحساب `hazelOkara` واكتب:
  ```
  /op DeepSeekHere
  ```
- بعدها جرّب `!help` أو `!spawn` في الشات.

> 💡 إذا ما عندك حساب GitHub، أنشئ واحد مجاناً — أو أعطني توكن GitHub وأنا أرفع المشروع وأجهّز Render.
> 💡 تقدر تغيّر أي إعداد من Render → Environment (مثل `AI_API_KEY` أو `BOT_OWNER_SECRET`) بدون تعديل الكود.

### الخيار 4: لوحة استضافتك الحالية (Pterodactyl Egg)

- إذا استضافتك تسمح بسيرفر ثاني بنوع **Node.js**:
  - ارفع ملفات المشروع عبر مدير الملفات.
  - Startup: `npm install --omit=dev && node index.js` (أو ثبّت الحزم مسبقاً ثم `node index.js`).
  - هذا يعتمد على خطتك عند المزوّد.

### Docker محلياً (للتجربة فقط)

```bash
docker compose up -d --build
docker compose logs -f
```

### بدون Docker — systemd

```bash
sudo cp -r deepseek-here /opt/deepseek-here
cd /opt/deepseek-here
sudo npm install --omit=dev
sudo cp deploy/deepseekhere.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now deepseekhere
journalctl -u deepseekhere -f
```

---

## ⚙️ الإعدادات (config.json + متغيرات البيئة)

| الإعداد | الافتراضي | الشرح |
|---|---|---|
| `server.host` / `MC_HOST` | `51.195.5.85` | عنوان سيرفر ماينكرافت |
| `server.port` / `MC_PORT` | `11649` | منفذ اللعبة |
| `server.version` / `MC_VERSION` | `auto` | إصدار العميل (auto يكتشف عبر ping + ViaBackwards) |
| `server.joinCommands` / `JOIN_COMMANDS` | `[]` | أوامر تنفذ بعد الدخول (مثل `/login كلمة`) مفصولة بـ `\|` |
| `bot.username` / `BOT_USERNAME` | `DeepSeekHere` | اسم البوت |
| `bot.owner` / `BOT_OWNER` | `hazelOkara` | المالك الوحيد |
| `bot.ownerSecret` / `BOT_OWNER_SECRET` | `""` | سر أوامر المالك (فارغ = معطّل) |
| `reconnect.baseDelayMs` | `5000` | بداية تأخير إعادة الاتصال |
| `reconnect.maxDelayMs` | `60000` | أقصى تأخير |
| `movement.enabled` | `true` | الحركة العشوائية |
| `movement.radius` | `20` | أقصى بعد يبتعد عن نقطة البداية |
| `ping.minDelayMs` / `ping.maxDelayMs` | `30` / `350` | نطاق تذبذب البنق |
| `build.commandDelayMs` | `250` | تأخير بين أوامر البناء |
| `ai.provider` / `AI_PROVIDER` | `pollinations` | `pollinations` \| `gemini` \| `openai` \| `none` |
| `ai.model` / `AI_MODEL` | `openai-fast` | اسم الموديل |
| `ai.apiKey` / `AI_API_KEY` | `""` | مفتاح اختياري |
| `ai.minIntervalMs` | `45000` | أقل فاصل بين ردّي ذكاء (مهم للحد المجاني) |
| `healthPort` / `HEALTH_PORT` / `PORT` | `0` (معطّل) | منفذ فحص الحالة JSON |

> كل متغيرات البيئة تتجاوز قيم `config.json`.

---

## 🔒 الأمان والخصوصية

- **لا تضع** كلمات مرور SFTP أو لوحة التحكم في المشروع أو `config.json` — البوت يحتاج فقط عنوان السيرفر ومنفذ اللعبة.
- السيرفر بوضع `offline-mode` → اسم `hazelOkara` غير محمي من انتحال الهوية. **فعّل `ownerSecret`**، أو الأفضل فعّل نظام تسجيل/حماية بالبلجنات.
- إذا انكتبت كلمات مرورك في شات سابق، غيّرها.
- التوكنز تُقرأ من متغيرات البيئة فقط (`AI_API_KEY`, `BOT_OWNER_SECRET`).

---

## 🧪 استكشاف الأخطاء

| الحالة | المعنى / الحل |
|---|---|
| `Reconnect #N in Xs` في اللوق | السيرفر مقفل أو غير متاح أو النت قطع — ينتظر ويعيد تلقائياً حتى يتصل |
| `Kicked: ...` | السيرفر طرد البوت — السبب مكتوب باللوق، ويعيد المحاولة |
| `!spawn` يقول "أحتاج OP" | نفّذ `/op DeepSeekHere` (أو الاسم الصحيح) من الشات/الكونسول |
| البناء توقف فجأة | السيرفر رفض الأوامر (تأكد OP) أو الشات محظور من البلجنز |
| البوت واقف مكانه | مو مشكلة — الحركة كل 6–16 ثانية وحركات قصيرة طبيعية |
| فحص الحالة | ضع `HEALTH_PORT=8080` ثم افتح `http://localhost:8080/` JSON |

---

## 📝 ملاحظات فنية

- **الإصدارات**: السيرفر يستخدم Paper 1.21.11 مع ViaVersion/ViaBackwards — لذلك البوت يكتشف الإصدار تلقائياً ويستخدم عميلاً مدعوماً من `mineflayer` ويتصل عبر ViaBackwards.
- **GrimAC**: الحركة مصممة لتكون آمنة (خطوات أرضية فقط، فحص الأرض والفراغ، بدون sprint/fly/تسلق).
- **إعادة الاتصال**: لا نهائية مع تراجع أُسّي حتى 60 ثانية + عشوائية بسيطة.
- **الذكاء الاصطناعي**: صف واحد بحد 2 رسائل، معدل ثابت، ورد احتياطي عند الفشل.
- **Ping Jitter**: يعمل عبر اعتراض حزم `keep_alive` وتأخير الرد العشوائي (لا يؤثر على اللعب لأن التأخير < 0.35 ثانية).

---

صنع بحب 💙 — **DeepSeekHere**
