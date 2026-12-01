export async function onRequest(context) {
  const url = new URL(context.request.url);
  const pathParts = url.pathname.split("/").filter(Boolean);

  // 1. ပင်မစာမျက်နှာ (/) သို့မဟုတ် အဆင့် (၂) ဆင့်အထက် ပါသော လမ်းကြောင်းများ (/love/..., /card/...) ကို မူလအတိုင်း လွှတ်ပေးမည်
  if (pathParts.length !== 1) {
    return context.next();
  }

  const slug = decodeURIComponent(pathParts[0]).trim();

  // 2. HTML/Static ဖိုင်အစစ်များ (/view, /view.html, /index.html, /preview.jpg စသည်) ကို ကြားဖြတ်မဖမ်းဘဲ တိုက်ရိုက်လွှတ်ပေးမည်
  const reserved = [
    "index", "index.html",
    "view", "view.html",
    "404", "404.html",
    "preview.jpg", "favicon.ico",
    "robots.txt", "sitemap.xml"
  ];

  if (!slug || reserved.includes(slug.toLowerCase()) || slug.includes(".")) {
    return context.next();
  }

  // 3. Short Link တစ်ဆင့်တည်း (/7k9x2m4q, /proj_xxx) များကိုသာ Firestore မှ ရှာဖွေပြသမည်
  const isPreview = url.searchParams.get("preview") === "1";
  const firebaseProjectId = "epostcards-f6ee2";
  const firestoreUrl = `https://firestore.googleapis.com/v1/projects/${firebaseProjectId}/databases/(default)/documents/user_projects/${encodeURIComponent(slug)}`;

  try {
    const res = await fetch(firestoreUrl);
    if (res.ok) {
      const data = await res.json();
      const fields = data.fields || {};
      const status = fields.status?.stringValue || "pending";
      const html = fields.html?.stringValue || "";

      if ((status === "approved" || isPreview) && html) {
        return new Response(html, {
          status: 200,
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "public, max-age=60"
          }
        });
      }
    }
  } catch (err) {}

  // Firestore ထဲမှာ မတွေ့ရင် မူလ Static ဖိုင် (သို့မဟုတ် 404) အတိုင်း ဆက်လွှတ်ပေးမည် — Redirect လုံးဝမလုပ်ပါ
  return context.next();
}
