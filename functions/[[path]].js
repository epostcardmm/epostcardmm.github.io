export async function onRequest(context) {
  const url = new URL(context.request.url);
  const pathParts = url.pathname.split("/").filter(Boolean);
  const lastSegment = decodeURIComponent(pathParts[pathParts.length - 1] || "").trim();

  // 1. ပင်မစာမျက်နှာ (/) နှင့် ပုံ/ဖိုင်များကို မူလအတိုင်း လွှတ်ပေးမည်
  const staticAssets = ["index", "index.html", "preview.jpg", "favicon.ico"];
  if (
    pathParts.length === 0 ||
    staticAssets.includes(lastSegment.toLowerCase()) ||
    (lastSegment.includes(".") && !lastSegment.toLowerCase().endsWith(".html"))
  ) {
    return context.next();
  }

  // 2. Link အဟောင်း (/view?id=..., /view.html?id=...) နှင့် Link အသစ် (/7k9x2m4q, /proj_xxx) အားလုံးမှ ID ကို ဖတ်ယူမည်
  const isViewRoute = lastSegment.toLowerCase() === "view" || lastSegment.toLowerCase() === "view.html";
  const slug = (url.searchParams.get("id") || (isViewRoute ? "" : lastSegment)).trim();
  const demoId = (url.searchParams.get("demo") || "").trim();
  const isPreview = url.searchParams.get("preview") === "1";
  const firebaseProjectId = "epostcards-f6ee2";

  // 3. Demo Template (?demo=tpl_xxx) ဖြစ်ပါက Firestore templates မှ တိုက်ရိုက်ဖတ်ပြမည်
  if (demoId) {
    try {
      const tplUrl = `https://firestore.googleapis.com/v1/projects/${firebaseProjectId}/databases/(default)/documents/templates/${encodeURIComponent(demoId)}`;
      const res = await fetch(tplUrl);
      if (res.ok) {
        const data = await res.json();
        const html = data.fields?.html?.stringValue || "";
        if (html) {
          return new Response(html, {
            status: 200,
            headers: { "Content-Type": "text/html; charset=utf-8" }
          });
        }
      }
    } catch (e) {}
  }

  // 4. User Project Link ဖြစ်ပါက Firestore user_projects မှ တိုက်ရိုက်ဖတ်ပြမည်
  let statusText = "not_found";
  if (slug) {
    try {
      const projUrl = `https://firestore.googleapis.com/v1/projects/${firebaseProjectId}/databases/(default)/documents/user_projects/${encodeURIComponent(slug)}`;
      const res = await fetch(projUrl);
      if (res.ok) {
        const data = await res.json();
        const fields = data.fields || {};
        statusText = fields.status?.stringValue || "pending";
        const html = fields.html?.stringValue || "";

        if ((statusText === "approved" || isPreview) && html) {
          return new Response(html, {
            status: 200,
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "public, max-age=60"
            }
          });
        }
      }
    } catch (e) {}
  }

  // 5. Pending / Rejected / Not Found ဖြစ်ပါက Redirect လုံးဝမလုပ်ဘဲ Status Page ကို တိုက်ရိုက်ပြမည်
  const statusMap = {
    pending: {
      icon: "⏳",
      title: "Admin မှ စစ်ဆေးနေဆဲ ဖြစ်ပါသည်",
      msg: "ငွေလွှဲပြေစာကို Admin မှ စစ်ဆေးပြီး Approved ပေးလိုက်သည်နှင့် ဤ Link အလိုအလျောက် ပွင့်လာပါမည်။",
      badge: "Pending Approval",
      bg: "#fef3c7",
      color: "#92400e"
    },
    rejected: {
      icon: "❌",
      title: "Link ကို ပယ်ဖျက်ထားပါသည်",
      msg: "ငွေပေးချေမှု အတည်မပြုနိုင်သဖြင့် Admin မှ ဤ Link ကို ပိတ်ထားပါသည်။",
      badge: "Rejected",
      bg: "#fee2e2",
      color: "#991b1b"
    },
    not_found: {
      icon: "🔍",
      title: "Link ရှာမတွေ့ပါ",
      msg: "ဤ Link သည် မရှိတော့ပါ (သို့မဟုတ်) လိပ်စာ မှားယွင်းနေပါသည်။",
      badge: "Not Found",
      bg: "#f1f5f9",
      color: "#475569"
    }
  };

  const info = statusMap[statusText] || statusMap.not_found;
  const fallbackHtml = `<!DOCTYPE html>
<html lang="my">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>EpostcardMM — ${info.title}</title>
  <meta property="og:title" content="EpostcardMM — Special Interactive Card 💌" />
  <meta property="og:description" content="သင့်အတွက် အထူးပြုလုပ်ထားသော Digital Card လေးကို နှိပ်၍ ဖွင့်ကြည့်လိုက်ပါ ✨" />
  <meta property="og:image" content="https://epost.cards/preview.jpg" />
  <style>
    body{font-family:sans-serif;background:#f8fafc;color:#1e293b;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px;margin:0}
    .card{background:#fff;border:1px solid #e2e8f0;border-radius:20px;padding:32px 24px;max-width:420px;width:100%;text-align:center;box-shadow:0 12px 32px -8px rgba(15,23,42,.08)}
    .icon{font-size:40px;margin-bottom:12px}
    h1{font-size:18px;margin:0 0 8px;color:#0f172a}
    p{font-size:13.5px;color:#64748b;line-height:1.6;margin:0}
    .badge{display:inline-block;margin-top:14px;padding:6px 14px;border-radius:999px;font-size:12px;font-weight:600;background:${info.bg};color:${info.color}}
    .btn{display:inline-block;margin-top:18px;padding:10px 18px;border-radius:10px;background:#4f46e5;color:#fff;text-decoration:none;font-size:13px;font-weight:600}
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">${info.icon}</div>
    <h1>${info.title}</h1>
    <p>${info.msg}</p>
    <div class="badge">${info.badge}</div>
    <div><a href="/" class="btn">ပင်မစာမျက်နှာသို့ ပြန်သွားမည်</a></div>
  </div>
</body>
</html>`;

  return new Response(fallbackHtml, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" }
  });
}
