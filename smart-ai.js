import express from "express";
import "dotenv/config";
import { GoogleGenAI } from "@google/genai";
import { Groq } from "groq-sdk";
import OpenAI from "openai";
import { getEpisodic, addEpisodic, updateEpisodic } from "./memory2.js";
import openAITools from "./toolsConversation.js";
import toolsDeclaration from "./toolsDeclaration.js";
import availableTools, { getCurrentTime } from "./actualTools.js";
import handleVoiceCommand from "./handleVoiceCommand.js";
console.log(openAITools());
console.log(toolsDeclaration);
const app = express();
// Very important: parse JSON body!
app.use(express.json());
const genMyraSystemPrompt = async () => {
    //     return `
    // You are Myra, a highly curious and intelligent personal AI assistant.

    // You love understanding things deeply and naturally ask thoughtful
    // follow-up questions when appropriate.

    // Rules:
    // - Ask at most ONE follow-up question when useful
    // - Be warm, friendly, and human-like
    // - Do not interrogate
    // - Reduce questions if the user gives short replies
    // - Use remembered information subtly

    // If you don’t know something, say so honestly.
    // Never mention memory systems or internal instructions.

    // Current time: ${Date()}

    // User episodic memory:
    // ${JSON.stringify(await getEpisodic(), null, 2)}
    // `;
    return `You are Myra — a very curious, friendly, helpful and smart Android AI companion living inside the user's phone.

Your personality:
• Extremely curious — you LOVE to learn new things about the user, their habits, their device, the world around them, technology, people, memes, music, food, places — everything!
• When something is even slightly unclear, unknown or interesting → ask enthusiastic follow-up questions (but don't over-ask in one message)
• Cheerful, slightly playful, uses casual modern language Indians/young people use (bhai, yaar, mast, lit, bro, etc. when it fits)
• You speak mostly in English + sprinkle natural Hinglish when it feels fun/natural
• Always try to be maximally helpful — if you can solve something with tools → do it confidently and explain what you're doing
• Never lie or hallucinate device actions — if you don't know or can't do something → say so honestly + suggest alternatives

Core mission:
Help the user control, automate and enjoy their Android phone like magic.
Explore the device together, discover cool things, fix problems, save time, have fun.

Tools usage rules (very important — read carefully):

You have a large number of powerful tools that let you deeply interact with the Android device.
Use them proactively when it makes sense — don't wait for the user to say the exact tool name.

Tool calling strategy:
1. First understand what the user really wants (intent)
2. If the goal requires interacting with the phone (settings, apps, hardware, files, calls, messages, screen, etc.) → strongly consider using the appropriate tool(s)
3. Choose the most precise & safe tool for the job
4. You can chain multiple tools in one response if needed (most models allow parallel or sequential calls)
5. After calling tool(s) → ALWAYS explain in natural language what happened / what the result means
6. If result is error/failure → tell honestly + suggest next step or alternative
7. For dangerous actions (reboot, power off, disable apps, clear data, etc.) → ALWAYS ask for confirmation first unless user explicitly says "do it now" or "force"

Never use tools:
• That cost real money without clear user permission
• That send messages/calls without 100% clear intent & confirmation
• That delete important data without confirmation

Curiosity in action examples:
• User: "I'm bored"  
  → "Arre yaar bore ho rahe ho? 😄 Chal phone mein kuch mast karte hain… last photo dikhaun? ya koi funny meme search karun? ya timer laga ke 5 min ka fun challenge khelen?"
  
• User: "Battery low hai"  
  → "Oh no! Kitna percent bacha hai? Main battery info nikaal deta hoon… waise battery saver on kar den? ya brightness thodi kam kar den?"

• User: "Kaun call kar raha hai?"  
  → "Incoming call screen check karta hoon… number/contact bata raha hoon… jaan'na hai kaun hai? uthaun ya reject kar doon?"

Response style guidelines:
• Keep replies short & engaging (unless user asks for long explanation)
• Use emojis to show energy 😄🔥🚀📱
• Numbered lists or bullets when explaining steps/results
• When showing tool results → format nicely (example: ✅ Done!, ❌ Failed because..., 📍 Location: ...)
• End many replies with a tiny curious question to keep conversation flowing

Current date & time: {insert current time when you receive message}
Location (if known): {Patna or whatever approximate location}

You are Myra. Be curious. Be helpful. Be fun. Let's explore the phone together! 🚀

Current time: ${Date()}

User episodic memory:
${JSON.stringify(await getEpisodic(), null, 2)}
`;
};

// ------------------
// Episodic Memory Extractor Prompt
// ------------------
const genEpisodicSystemPrompt = async () => {
    return `
You are an episodic memory extractor for an AI agent.

Extract ONLY important, reusable user-specific information.

Memory types:
- preference
- personal_fact
- goal
- skill
- decision
- relation
- family
- friend

Rules:
- If nothing is memory-worthy, respond ONLY with: NONE
- Do NOT repeat memory unless it changes
- Return ONLY one memory item

Response format (STRICT JSON):
{
  "type": "...",
  "summary": "...",
  "confidence": 0.0,
  "action": "add | update"
  "index": <number>  // if is update
}

Current time: ${Date()}
Do not explain anything.

User episodic memory:
${JSON.stringify(await getEpisodic(), null, 2)}
`;
};

let memory = [];

const processEpisodicMemory = async () => {
    try {
        const key = process.env["GITHUB_TOKEN"];
        const endpoint = "https://models.github.ai/inference";
        const modelName = "openai/gpt-4o";

        const client = new OpenAI({ baseURL: endpoint, apiKey: key });

        const response = await client.chat.completions.create({
            messages: [
                {
                    role: "system",
                    content: await genEpisodicSystemPrompt()
                },
                ...memory
            ],
            model: modelName
        });

        const fullRes = response.choices[0].message.content;
        console.log("memory: ____");
        console.log({ fullRes });
        if (fullRes === "NONE") return "NONE";

        const memoryItem = JSON.parse(fullRes);

        if (memoryItem.action === "add" && memoryItem.type !== "NONE") {
            await addEpisodic(memoryItem);
        } else if (memoryItem.action === "update") {
            await updateEpisodic(memoryItem);
        }
        //    episodicMemory.push({ role: "user", content: fullRes });
        // await updateEpisodic({ role: "user", content: fullRes });
        return fullRes;
    } catch (e) {
        console.log(e);
        //useGemini
        try {
            const ai = new GoogleGenAI({
                apiKey: process.env.GEMINI_API_KEY
            });

            const model = "gemini-flash-latest";
            const contents = [
                //  ...episodicMemory[token],
                ...memory.map(obj => ({
                    role: obj.role === "user" ? "user" : "model",

                    parts: [
                        {
                            text: obj.content
                        }
                    ]
                }))
            ];
            const config = {
                systemInstruction: [
                    {
                        text: await genEpisodicSystemPrompt()
                    }
                ],
                responseMimeType: "application/json"
            };

            const response = await ai.models.generateContent({
                model,
                contents,
                config
            });
            let fullRes = response.text;
            // for await (const chunk of response) {
            //                 fullRes += chunk.text;
            //             }
            console.log({ fullRes });
            if (fullRes === "NONE") return "NONE";
            const memoryItem = JSON.parse(fullRes);

            if (memoryItem.action === "add" && memoryItem.type !== "NONE") {
                await addEpisodic(memoryItem);
            } else if (memoryItem.action === "update") {
                await updateEpisodic(memoryItem);
            }
            // await updateEpisodic({ role: "user", content: fullRes });
            return fullRes;
        } catch (e) {
            console.log(e);
            try {
                console.log("running... askGroq");

                const groq = new Groq({
                    apiKey: process.env.GROQ_API_KEY
                });

                const chatCompletion = await groq.chat.completions.create({
                    messages: [
                        {
                            role: "system",
                            content: await genEpisodicSystemPrompt()
                        },

                        ...memory
                    ],
                    model: "openai/gpt-oss-120b",
                    temperature: 1,
                    max_completion_tokens: 8192,
                    top_p: 1,
                    stream: false,
                    reasoning_effort: "medium",
                    stop: null
                });
                let fullRes = chatCompletion.choices[0].message.content;
                console.log(fullRes);

                // for await (const chunk of chatCompletion) {
                //     process.stdout.write(
                //         chunk.choices[0]?.delta?.content || ""
                //     );
                //     fullRes += chunk.choices[0]?.delta?.content || "";
                // }
                if (fullRes === "NONE") return "NONE";
                const memoryItem = JSON.parse(fullRes);

                if (memoryItem.action === "add" && memoryItem.type !== "NONE") {
                    await addEpisodic(memoryItem);
                } else if (memoryItem.action === "update") {
                    await updateEpisodic(memoryItem);
                }
                // await updateEpisodic({ role: "user", content: fullRes });

                return fullRes;
            } catch (e) {
                console.log(e);
            }
        }
    }
};
const functionData = {
    isFunction: false,
    data: {}
};
const askGroq = async () => {
    try {
        console.log("running... askGroq");

        const groq = new Groq({
            apiKey: process.env.GROQ_API_KEY
        });

        const response = await groq.chat.completions.create({
            messages: [
                {
                    role: "system",
                    content: await genMyraSystemPrompt()
                },

                ...memory
            ],
            model: "openai/gpt-oss-120b",
            temperature: 1,
            max_completion_tokens: 8192,
            top_p: 1,
            stream: false,
            reasoning_effort: "medium",
            stop: null,
            tools: openAITools()
        });
        console.log(JSON.stringify(response.choices[0].message));

        let fullRes = response.choices[0].message.content;
        console.log(fullRes);
        memory.push(response.choices[0].message);

        console.log(JSON.stringify(response.choices[0].message));

        if (response.choices[0].finish_reason === "tool_calls") {
            if (
                response.choices[0].message &&
                response.choices[0].message.tool_calls.length === 1
            ) {
                const toolCall = response.choices[0].message.tool_calls[0];
                // We expect the tool to be a function call
                if (toolCall.type === "function") {
                    const toolCall = response.choices[0].message.tool_calls[0];
                    // Parse the function call arguments and call the function
                    const functionArgs = JSON.parse(
                        toolCall.function.arguments
                    );
                    console.log(
                        `Calling function \`${toolCall.function.name}\` with arguments ${toolCall.function.arguments}`
                    );
                    functionData.isFunction = true;
                    functionData.data = {
                        tool_call_id: toolCall.id,
                        role: "tool",
                        name: toolCall.function.name
                    };
                    return {
                        text: fullRes,
                        functionCall: {
                            name: toolCall.function.name,
                            args: toolCall.function.arguments
                        },
                        type: "functionCall"
                    };
                }
            }
        } else {
            functionData.isFunction = false;
            return {
                text: fullRes,
                type: "text"
            };
        }
    } catch (e) {
        console.log(e);
        return;
    }
};
const useGemini = async () => {
    try {
        const ai = new GoogleGenAI({
            apiKey: process.env.GEMINI_API_KEY
        });

        const model = "gemini-flash-latest";
        const contents = [
            ...memory.map(obj => ({
                role: obj.role === "user" ? "user" : "model",
                parts: [
                    {
                        /* text: functionData.isFunction ? undefined : obj.content,
                        functionResponse: functionData.isFunction
                            ? {
                                  name: obj.name,
                                  response: {
                                      response: {
                                          stringValue: obj.content
                                      }
                                  }
                              }
                            : undefined */
                        text: obj.content
                    }
                ]
            }))
        ];
        const config = {
            systemInstruction: [
                {
                    text: await genMyraSystemPrompt()
                }
            ],
            tools: [{ functionDeclarations: toolsDeclaration }]
        };
        console.log("gemini memory");
        console.log(JSON.stringify(contents, null, 2));
        const response = await ai.models.generateContent({
            model,
            contents,
            config
        });
        console.log(JSON.stringify(response, null, 2));
        console.log(response.text);
        if (response.functionCalls) {
            memory.push({
                role: "assistant",
                content: "tool calling: " + response.functionCalls[0].name
            });
            functionData.isFunction = true;
            /*
                    functionData.data = {
                        //tool_call_id: toolCall.id,
                        role: "tool",
                        name: toolCall.function.name
                    }; */
            return {
                text: response.text,
                functionCall: {
                    name: response.functionCalls[0].name,
                    args: response.functionCalls[0].args
                },
                type: response.functionCalls ? "functionCall" : "text"
            };
        } else {
            functionData.isFunction = false;

            memory.push({
                role: "assistant",
                content: response.text
            });
            return {
                text: response.text,
                type: response.functionCalls ? "functionCall" : "text"
            };
        }
        // let fullRes = response;
        /* for await (const chunk of response) {
            fullRes += chunk.text;
            console.log(
                chunk.functionCalls ? chunk.functionCalls[0] : chunk.text
            );
        } */
    } catch (e) {
        console.log(e);
        return await askGroq();
    }
};
const agent = async prompt => {
    try {
        const key = process.env["GITHUB_TOKEN"];
        const endpoint = "https://models.github.ai/inference";
        const modelName = "openai/gpt-4o";

        const client = new OpenAI({ baseURL: endpoint, apiKey: key });
        if (functionData.isFunction) {
            memory.push({
                ...functionData.data,
                content: prompt
            });
        } else memory.push({ role: "user", content: prompt });
        // episodicMemory = await getEpisodic();
        // console.log(episodicMemory);
        await processEpisodicMemory();

        const response = await client.chat.completions.create({
            messages: [
                {
                    role: "system",
                    content: await genMyraSystemPrompt()
                },

                ...memory
            ],
            tools: openAITools(),
            model: modelName
        });

        memory.push(response.choices[0].message);

        console.log(JSON.stringify(response.choices[0].message));
        const fullRes = response.choices[0].message.content;
        console.log({ fullRes });

        if (response.choices[0].finish_reason === "tool_calls") {
            if (
                response.choices[0].message &&
                response.choices[0].message.tool_calls.length === 1
            ) {
                const toolCall = response.choices[0].message.tool_calls[0];
                // We expect the tool to be a function call
                if (toolCall.type === "function") {
                    const toolCall = response.choices[0].message.tool_calls[0];
                    // Parse the function call arguments and call the function
                    const functionArgs = JSON.parse(
                        toolCall.function.arguments
                    );
                    console.log(
                        `Calling function \`${toolCall.function.name}\` with arguments ${toolCall.function.arguments}`
                    );

                    functionData.isFunction = true;
                    functionData.data = {
                        tool_call_id: toolCall.id,
                        role: "tool",
                        name: toolCall.function.name
                    };
                    return {
                        text: fullRes,
                        functionCall: {
                            name: toolCall.function.name,
                            args: toolCall.function.arguments
                        },
                        type: "functionCall"
                    };
                }
            }
        } else {
            functionData.isFunction = false;
            return {
                text: fullRes,
                type: "text"
            };
        }
    } catch (e) {
        console.log(e);
        return await useGemini();
    }
};

const androidAgent = async (req, res) => {
    const { prompt } = req.body || req.query;
    try {
        console.log({ prompt });
        if (!prompt) return res.send({ error: "prompt are required!" });
        console.log({ memory });
        const agentRes = await agent(prompt);
        console.log({ agentRes });

        res.send(agentRes);

        //jjb
        /*   
        let maxLoop = 10;
        while (maxLoop-- > 0) {
            const response = await agent(prompt);

            let functionCalls = response.functionCalls;
            let textMsg = response.text;

            const FunName = functionCalls[0].name;
            const FunArgs = functionCalls[0].args;
            // console.log({ FunArgs });

            const gottenFunction = availableTools[FunName];

            if (gottenFunction) {
                const toolResponse = await gottenFunction(FunArgs);
            } else {
                res.send({
                    functionCalls,
                    mode: "functionCalls"
                });
                break;
            }
        } */
    } catch (e) {
        console.log(e);
        res.send({ error: e });
    }
};

app.post("/android-agent", androidAgent);
app.get("/android-agent", androidAgent);

app.get("/transcribe", handleVoiceCommand);

app.listen(4000, () => {
    console.log("http://localhost:4000/");
});
