// server.js
import fs from "fs";
import Groq from "groq-sdk";
import "dotenv/config";

// ────────────────────────────────────────────────
//  Configuration
// ────────────────────────────────────────────────
const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY
    // ↑ Use environment variable in production!
});

const handleVoiceCommand = async (req, res) => {
    try {
        const transcription = await groq.audio.transcriptions.create({
            // file: fs.createReadStream(filePath),
            file: fs.createReadStream(
                "/sdcard/Macrodroid/Voice command/voice command.mp4"
            ),
            model: "whisper-large-v3-turbo",
            temperature: 0,
            language: "hi", // ← remove or set to undefined for auto-detect
            response_format: "verbose_json"
        });

        console.log(transcription);
        res.json({
            success: true,
            text: transcription.text,
            detectedLanguage: transcription.language || "unknown",
            duration: transcription.duration,
            words: transcription.words // present in verbose_json
            //originalFilename: originalName
        });
    } catch (error) {
        console.error("Error during transcription:", error);

        const status = error?.status || 500;
        const message = error?.message || "Transcription failed";

        res.status(status).json({
            error: message,
            details: error?.error?.message
        });
    }
};
export default handleVoiceCommand;
