export async function onRequest(context) {
  const url = new URL(context.request.url);
  const pathParts = url.pathname.split("/").filter(Boolean);

  // /7k9x2m4q ကဲ့သို့ အဆင့်တစ်ဆင့်တည်းပါသော Short Link များကိုသာ ဖမ်းယူမည်
  if (pathParts.length !== 1) {
    return context.next();
  }

  const slug = decodeURIComponent(pathParts[0]).trim();
  const ignored = [
    "index.html",
    "view.html",
    "404.html",
    "preview.jpg",
    "favicon.ico",
    "_redirects"
  ];

  if (!slug || ignored.includes(slug.toLowerCase()) || slug.includes(".")) {
    return context.next();
  }

  const isPreview = url.searchParams.get("preview") === "1";
  const firebaseProjectId = "epostcards-f6ee2";
  const firestoreUrl = `https://firestore.googleapis.com/v1/projects/${firebaseProjectId}/databases/(default)/documents/user_projects/${encodeURIComponent(slug)}`;

  try {
    const res = await fetch(firestoreUrl);
    if (!res.ok) {
      return context.next();
    }

    const data = await res.json();
    const fields = data.fields || {};
    const status = fields.status?.stringValue || "pending";
    const html = fields.html?.stringValue || "";

    // Approved ဖြစ်ပြီးသား (သို့မဟုတ် ?preview=1) ဆိုပါက HTML အပြည့်အစုံကို HTTP 200 ဖြင့် တိုက်ရိုက်ပြန်ပေးမည်
    if ((status === "approved" || isPreview) && html) {
      return new Response(html, {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "public, max-age=60, s-maxage=60"
        }
      });
    }
  } catch (err) {
    // Error တစ်စုံတစ်ရာရှိပါက 404.html fallback သို့ ဆက်ပို့မည်
  }

  return context.next();
}
