import { Router, type IRouter } from "express";
import { ScreeningReportBody, ScreeningTurnBody } from "@workspace/api-zod";

const router: IRouter = Router();

type Message = { role: "user" | "assistant"; content: string };

function isHindi(language: string) {
  return language === "hi-IN";
}

function userMessages(messages: Message[], current?: string) {
  return [...messages.filter((message) => message.role === "user"), ...(current ? [{ role: "user" as const, content: current }] : [])];
}

function nextPhase(messages: Message[]) {
  const count = messages.filter((message) => message.role === "user").length;
  if (count <= 1) return "concern";
  if (count === 2) return "duration";
  if (count === 3) return "severity";
  if (count === 4) return "symptoms";
  return "complete";
}

router.post("/screening/turn", (req, res) => {
  const parsed = ScreeningTurnBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Please provide a valid screening turn." });
    return;
  }

  const { language, messages, userMessage } = parsed.data;
  const allUserMessages = userMessages(messages, userMessage);
  const count = allUserMessages.length;
  const hindi = isHindi(language);
  let reply = "";
  let complete = false;

  if (count === 1) {
    reply = hindi
      ? "धन्यवाद। आपकी मुख्य परेशानी या लक्षण क्या है?"
      : "Thank you. What is the main concern or symptom you’d like to talk about?";
  } else if (count === 2) {
    reply = hindi
      ? "समझ गया। यह परेशानी कब से हो रही है?"
      : "I understand. How long has this been going on?";
  } else if (count === 3) {
    reply = hindi
      ? "ठीक है। अभी इसकी तीव्रता 1 से 10 के पैमाने पर कितनी है?"
      : "Got it. On a scale from 1 to 10, how severe is it right now?";
  } else if (count === 4) {
    reply = hindi
      ? "धन्यवाद। क्या इसके साथ कोई और लक्षण हैं, जैसे बुखार, चक्कर, सांस लेने में परेशानी या उल्टी?"
      : "Thanks. Are there any other symptoms, such as fever, dizziness, trouble breathing, or nausea?";
  } else {
    reply = hindi
      ? "बहुत धन्यवाद। मेरे पास अभी आपकी शुरुआती जानकारी है। आप कॉल समाप्त कर सकते हैं और अपनी रिपोर्ट देख सकते हैं।"
      : "Thank you. I have the key details from this initial screen. You can end the call now to review your report.";
    complete = true;
  }

  res.json({ reply, phase: nextPhase(allUserMessages), complete });
});

function findAnswer(messages: Message[], index: number) {
  return messages.filter((message) => message.role === "user")[index]?.content?.trim() || "Not provided";
}

router.post("/screening/report", (req, res) => {
  const parsed = ScreeningReportBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Please provide a valid screening transcript." });
    return;
  }

  const { language, messages } = parsed.data;
  const answers = messages.filter((message) => message.role === "user");
  const first = findAnswer(messages, 0);
  const concern = findAnswer(messages, 1);
  const duration = findAnswer(messages, 2);
  const severity = findAnswer(messages, 3);
  const related = findAnswer(messages, 4);
  const hindi = isHindi(language);
  const report = {
    patientName: first,
    mainConcern: concern,
    symptoms: related === "Not provided" ? [] : related.split(/,| और | and /i).map((item) => item.trim()).filter(Boolean),
    duration,
    severity,
    followUp: answers.length < 4
      ? (hindi ? "कॉल जल्दी समाप्त हुई; अधिक जानकारी के लिए चिकित्सक से बात करें।" : "The call ended before the full screen was complete; consider sharing the missing details with a clinician.")
      : (hindi ? "लक्षण बने रहने या बिगड़ने पर चिकित्सकीय सलाह लें।" : "Consider clinical follow-up, especially if symptoms persist, worsen, or feel unusual for you."),
    disclaimer: hindi
      ? "यह एक प्रारंभिक स्क्रीनिंग सारांश है, निदान नहीं। आपात स्थिति में तुरंत स्थानीय आपातकालीन सेवा से संपर्क करें।"
      : "This is an initial screening summary, not a diagnosis. If you may be experiencing an emergency, contact local emergency services immediately.",
  };

  res.json(report);
});

export default router;