export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "ยังไม่ได้ตั้งค่า GROQ_API_KEY บน Vercel" });
  }

  try {
    const { imageDataUrl, packType, count } = req.body || {};
    if (!imageDataUrl) {
      return res.status(400).json({ error: "ไม่พบข้อมูลรูปภาพ" });
    }

    const safeCount = Number(count) > 0 ? Number(count) : 1;
    const safePack = packType || "หน่วย";

    const prompt = `
คุณเป็นผู้ช่วยคำนวณและวิเคราะห์ข้อมูลฉลากเครื่องดื่มเพื่อการเรียนรู้ (โหมดทดลอง Beta)
ผู้ใช้นำเข้า: ${safeCount} ${safePack}
กรุณาทำตามลำดับนี้และระบุหน่วยให้ชัดเจนทุกครั้ง:
1. อ่านปริมาตรต่อหน่วยและปริมาณสารจากฉลาก (หากตัวเลขไม่ชัดหรือมองไม่เห็น ให้เขียนว่า "ไม่ชัดเจนบนภาพ" ห้ามเดาตัวเลขเอง)
2. คำนวณความเข้มข้น (เช่น mg/100 mL หรือ %w/v) และปริมาณสารรวมที่ได้รับเมื่อบริโภค ${safeCount} ${safePack} พร้อมแสดงวิธีคำนวณสั้นๆ
3. เทียบกับเกณฑ์อ้างอิงด้านสุขภาพ โดยระบุกลุ่มประชากรและประเภทเกณฑ์ (เช่น ปริมาณสูงสุดที่แนะนำให้จำกัดต่อวัน) คิดเป็นกี่ % ของเกณฑ์ และอธิบายผลที่อาจเกิดขึ้นเมื่อได้รับมากเกินไปหรือข้อจำกัด (ห้ามสรุปว่าทุกสารมีปริมาณขั้นต่ำที่จำเป็นต้องบริโภค และห้ามวินิจฉัยสุขภาพรายบุคคล)
ตอบเป็นภาษาไทยแบบกระชับ อ่านง่าย เป็นระเบียบ
`.trim();

    const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: "meta-llama/llama-4-scout-17b-16e-instruct",
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: prompt },
              { type: "image_url", image_url: { url: imageDataUrl } }
            ]
          }
        ],
        temperature: 0.2
      })
    });

    const data = await groqRes.json();
    if (!groqRes.ok) {
      return res.status(groqRes.status).json({
        error: data?.error?.message || "Groq API ตอบกลับผิดพลาด"
      });
    }

    const resultText = data?.choices?.[0]?.message?.content || "ไม่ได้รับข้อความตอบกลับ";
    return res.status(200).json({ result: resultText });
  } catch (err) {
    return res.status(500).json({ error: err.message || "เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์" });
  }
}
