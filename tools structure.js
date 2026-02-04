import OpenAI from "openai";

const token = process.env["GITHUB_TOKEN"];
const endpoint = "https://models.github.ai/inference";
const modelName = "openai/gpt-4o";

function getFlightInfo({ originCity, destinationCity }) {
    if (originCity === "Seattle" && destinationCity === "Miami") {
        return JSON.stringify({
            airline: "Delta",
            flight_number: "DL123",
            flight_date: "May 7th, 2024",
            flight_time: "10:00AM"
        });
    }
    return JSON.stringify({ error: "No flights found between the cities" });
}

const namesToFunctions = {
    getFlightInfo: data => getFlightInfo(data)
};

export async function main() {
    const tool = {
        type: "function",
        function: {
            name: "getFlightInfo",
            description:
                "Returns information about the next flight between two cities." +
                "This includes the name of the airline, flight number and the date and time" +
                "of the next flight",
            parameters: {
                type: "object",
                properties: {
                    originCity: {
                        type: "string",
                        description:
                            "The name of the city where the flight originates"
                    },
                    destinationCity: {
                        type: "string",
                        description: "The flight destination city"
                    }
                },
                required: ["originCity", "destinationCity"]
            }
        }
    };

    const client = new OpenAI({ baseURL: endpoint, apiKey: token });

    let messages = [
        {
            role: "system",
            content:
                "You an assistant that helps users find flight information."
        },
        {
            role: "user",
            content:
                "I'm interested in going to Miami. What is the next flight there from Seattle?"
        }
    ];

    let response = await client.chat.completions.create({
        messages: messages,
        tools: [tool],
        model: modelName
    });

    // We expect the model to ask for a tool call
    if (response.choices[0].finish_reason === "tool_calls") {
        // Append the model response to the chat history
        messages.push(response.choices[0].message);

        // We expect a single tool call
        if (
            response.choices[0].message &&
            response.choices[0].message.tool_calls.length === 1
        ) {
            const toolCall = response.choices[0].message.tool_calls[0];
            // We expect the tool to be a function call
            if (toolCall.type === "function") {
                const toolCall = response.choices[0].message.tool_calls[0];
                // Parse the function call arguments and call the function
                const functionArgs = JSON.parse(toolCall.function.arguments);
                console.log(
                    `Calling function \`${toolCall.function.name}\` with arguments ${toolCall.function.arguments}`
                );
                const callableFunc = namesToFunctions[toolCall.function.name];
                const functionReturn = callableFunc(functionArgs);
                console.log(`Function returned = ${functionReturn}`);

                // Append the function call result fo the chat history
                messages.push({
                    tool_call_id: toolCall.id,
                    role: "tool",
                    name: toolCall.function.name,
                    content: functionReturn
                });

                response = await client.chat.completions.create({
                    messages: messages,
                    tools: [tool],
                    model: modelName
                });
                console.log(
                    `Model response = ${response.choices[0].message.content}`
                );
            }
        }
    }
}

main().catch(err => {
    console.error("The sample encountered an error:", err);
});



import { GoogleGenAI, Type } from '@google/genai';

// Configure the client
const ai = new GoogleGenAI({});

// Define the function declaration for the model
const scheduleMeetingFunctionDeclaration = {
  name: 'schedule_meeting',
  description: 'Schedules a meeting with specified attendees at a given time and date.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      attendees: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: 'List of people attending the meeting.',
      },
      date: {
        type: Type.STRING,
        description: 'Date of the meeting (e.g., "2024-07-29")',
      },
      time: {
        type: Type.STRING,
        description: 'Time of the meeting (e.g., "15:00")',
      },
      topic: {
        type: Type.STRING,
        description: 'The subject or topic of the meeting.',
      },
    },
    required: ['attendees', 'date', 'time', 'topic'],
  },
};

// Send request with function declarations
const response = await ai.models.generateContent({
  model: 'gemini-3-flash-preview',
  contents: 'Schedule a meeting with Bob and Alice for 03/27/2025 at 10:00 AM about the Q3 planning.',
  config: {
    tools: [{
      functionDeclarations: [scheduleMeetingFunctionDeclaration]
    }],
  },
});

// Check for function calls in the response
if (response.functionCalls && response.functionCalls.length > 0) {
  const functionCall = response.functionCalls[0]; // Assuming one function call
  console.log(`Function to call: ${functionCall.name}`);
  console.log(`Arguments: ${JSON.stringify(functionCall.args)}`);
  // In a real app, you would call your actual function here:
  // const result = await scheduleMeeting(functionCall.args);
} else {
  console.log("No function call found in the response.");
  console.log(response.text);
}


from groq import Groq

client = Groq()
completion = client.chat.completions.create(
    model="openai/gpt-oss-120b",
    messages=[
      {
        "role": "user",
        "content": ""
      }
    ],
    temperature=1,
    max_completion_tokens=8192,
    top_p=1,
    reasoning_effort="medium",
    stream=False,
    stop=None,
    tools=[{"type":"function","function":{"name":"get water","description":"get water","parameters":{"type":"object","properties":{}}}}]
)

print(completion.choices[0].message)
