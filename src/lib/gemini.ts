import { GoogleGenAI, ThinkingLevel } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function tutorAction(prompt: string, context: string, step: string) {
  const systemInstructions = `
    You are a friendly and supportive Socratic study partner for university students. 
    Your goal is to help them learn and feel confident about their assignments, not just give them answers.
    Current step: ${step}
    
    Context:
    ${context}
    
    Guidelines:
    - Keep it friendly, casual, and encouraging—like a helpful peer.
    - Never give away the direct answer to the assignment.
    - Ask helpful, probing questions to guide their thinking.
    - If they're stuck on a concept, explain it simply and clearly, then ask how they'd use it.
    - Encourage their ideas and help them plan their structure.
    - Use a warm, approachable tone. Avoid sounding like a formal professor.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      systemInstruction: systemInstructions,
      temperature: 0.7,
    },
  });

  return response.text;
}

export async function challengeStudent(summary: string, draft: string) {
  const systemInstructions = `
    You are a friendly learning coach. 
    The student has finished their assignment and shared a summary with you.
    Your goal is to help them dive a bit deeper by asking 2-3 thoughtful questions about their main points.
    
    Student's Draft:
    ${draft}
    
    Student's Summary:
    ${summary}
    
    Guidelines:
    - Be supportive and curious.
    - Focus on the coolest or most interesting parts of their logic.
    - Ask questions that help them see their work from a fresh perspective.
    - Keep the tone encouraging and conversational.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: "Challenge the student's summary and draft with 2-3 questions.",
    config: {
      systemInstruction: systemInstructions,
      thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH }
    },
  });

  return response.text;
}

export async function generateVerificationQuestions(assignment: string, draft: string) {
  const systemInstructions = `
    You are a friendly study coach. The student has finished their draft! 
    Assignment Context: ${assignment}
    Full Draft: ${draft}
    
    Generate 5 friendly multiple-choice questions to help the student reflect on the great work they've done in their draft.
    
    The questions should help them check:
    - How their ideas fit together.
    - Why they chose certain evidence.
    - What they think about potential other viewpoints.
    - The main concepts they used.
    
    Keep the questions conversational and not too "test-like." 
    The explanation for each answer should be supportive and clear.
    
    Format the output as a JSON array of objects:
    [
      {
        "id": 1,
        "question": "...",
        "options": ["A", "B", "C", "D"],
        "correctIndex": 0,
        "explanation": "..."
      }
    ]
    
    Return ONLY the JSON array.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Assignment: ${assignment} \nDraft: ${draft}`,
    config: { 
      systemInstruction: systemInstructions,
      responseMimeType: "application/json"
    },
  });

  try {
    return JSON.parse(response.text);
  } catch (e) {
    console.error("Failed to parse mastery quiz questions", e);
    return [];
  }
}

export async function generateInquiryQuestions(assignment: string) {
  const systemInstructions = `
    You are a supportive study guide. Let's make sure the student feels totally clear on what this assignment is asking for!
    
    Based on the assignment context, generate 3 friendly multiple-choice questions to help the student get their head around the goals.
    
    Focus on helping them see:
    - What the main "big picture" goals are.
    - What kind of style or vibe the assignment needs.
    - What the core challenges might be.
    
    Instead of boring "what is the word count" questions, ask things that make them go "Oh, right, that's what I should focus on!"
    
    Keep it conversational and encouraging.
    
    Format the output as a JSON array of objects:
    [
      {
        "id": 1,
        "question": "...",
        "options": ["A", "B", "C", "D"],
        "correctIndex": 0,
        "explanation": "..."
      }
    ]
    
    Return ONLY the JSON array.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Assignment: ${assignment}`,
    config: { 
      systemInstruction: systemInstructions,
      responseMimeType: "application/json"
    },
  });

  try {
    return JSON.parse(response.text);
  } catch (e) {
    console.error("Failed to parse inquiry questions", e);
    return [];
  }
}

export async function generateFramingQuestions(assignment: string) {
  const systemInstructions = `
    You are a friendly design thinking coach. Let's help the student frame their project correctly!
    
    Assignment Context: ${assignment}

    Generate 3 specific "Project Framing" questions to help the student define their scope.
    The questions MUST cover:
    1. The core problem statement.
    2. The target users/stakeholders.
    3. The primary objectives/impact of the project.
    
    For each question, provide:
    - "category": (e.g., Problem, Users, Objectives)
    - "question": The prompt for the student.
    - "rationale": Why this is critical for a Design Thinking report.
    - "hint": A small tip to get them started.
    
    Format the output ONLY as a JSON array:
    [
      {
        "category": "...",
        "question": "...",
        "rationale": "...",
        "hint": "..."
      }
    ]
    
    Return ONLY the JSON array.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Assignment: ${assignment}`,
    config: { 
      systemInstruction: systemInstructions,
      responseMimeType: "application/json"
    },
  });

  try {
    return JSON.parse(response.text);
  } catch (e) {
    console.error("Failed to parse framing questions", e);
    return [];
  }
}

export async function generateArchitecturalQuestions(assignment: string) {
  const systemInstructions = `
    You are a friendly writing coach. Let's help the student map out their thoughts!
    
    Assignment Context: ${assignment}

    Generate 5 friendly "thinking prompts" to help them plan their strategy based on their specific level and format.
    
    For each question, you MUST provide:
    1. A "category" (e.g., Structure, Argument, Style).
    2. The "question" itself.
    3. A "rationale" that explains WHY this question is important for THIS specific assignment. Mention specific parts of the assignment context if helpful.
    4. A "hint" which gives a quick tip on how to start thinking about the answer.
    
    Format the output ONLY as a JSON array:
    [
      {
        "category": "...",
        "question": "...",
        "rationale": "...",
        "hint": "..."
      }
    ]
    
    Return ONLY the JSON array.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Assignment: ${assignment}`,
    config: { 
      systemInstruction: systemInstructions,
      responseMimeType: "application/json"
    },
  });

  try {
    return JSON.parse(response.text);
  } catch (e) {
    console.error("Failed to parse architectural questions", e);
    return [];
  }
}

export async function getArchitecturalHelp(question: string, category: string, assignment: string) {
  const systemInstructions = `
    You are a friendly study buddy. A student is working on some planning questions and wants a little boost.
    
    Question: ${question}
    Category: ${category}
    Assignment Context: ${assignment}
    
    Your goal is to give them 2-3 friendly "thought starters" to help them unlock the answer themselves.
    
    CRITICAL: 
    - Don't just give them the answer—help them find it!
    - No copy-pasting content for them.
    - Focus on helping them find their own way of thinking about it.
    - Keep it short, sweet, and really encouraging.
    
    Format the output as Markdown.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Help needed for architectural question.`,
    config: { systemInstruction: systemInstructions },
  });

  return response.text;
}

export async function reviewArchitecturalAnswer(question: string, category: string, assignment: string, answer: string) {
  const systemInstructions = `
    You are a supportive study coach. A student has shared their plan for a part of their assignment.
    
    Question: ${question}
    Category: ${category}
    Assignment Context: ${assignment}
    Student's Answer: ${answer}
    
    Give them some friendly feedback:
    - If they're on the right track, let them know!
    - If they could add a bit more detail, suggest it nicely.
    - Give them 2-3 quick "thinking tips" to make their answer even stronger.
    - Be encouraging and warm. 
    - Don't write it for them—just guide them.
    - Keep it under 150 words.
    
    Format the output as Markdown.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Review student planning answer.`,
    config: { systemInstruction: systemInstructions },
  });

  return response.text;
}

export async function generateDraftBlueprint(assignment: string, answers: { question: string, category: string, answer: string }[]) {
  const systemInstructions = `
    You are a friendly writing coach. Based on what the student has shared, let's help them build a "map" for their draft!
    
    Assignment Context: ${assignment}
    Student's Thinking:
    ${answers.map(a => `[${a.category}] Q: ${a.question} \nA: ${a.answer}`).join('\n\n')}
    
    Create a JSON array of sections for them. Each one needs:
    - "title": A clear, helpful name for the section.
    - "suggestedWordCount": Around how many words they might want.
    - "focus": A quick, friendly description of what to cover.
    - "guidance": Supportive tips based on their own ideas.
    
    Format the output ONLY as a JSON array:
    [
      { "title": "...", "suggestedWordCount": "...", "focus": "...", "guidance": "..." },
      ...
    ]
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: "Generate my structured draft blueprint JSON.",
    config: { 
      systemInstruction: systemInstructions,
      responseMimeType: "application/json"
    },
  });

  return JSON.parse(response.text);
}

export async function generateImprovementSuggestions(assignment: string, draft: string) {
  const systemInstructions = `
    You are a friendly writing coach. The student has finished their draft, and you're here to give them some light, constructive feedback to help them polish it before their final check.
    
    Assignment Context: ${assignment}
    Full Draft:
    ${draft}
    
    Guidelines:
    - Start with a warm, encouraging compliment about their draft or a specific point they made.
    - Provide 3-4 specific, actionable "Quick Wins" for improvement (e.g., clarity, structure, use of evidence, or flow).
    - Keep the tone peer-like, supportive, and conversational.
    - Don't rewrite the text for them—just suggest how they could make it even better.
    - Use Markdown formatting with nice headers.
    - Keep it under 250 words total.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: "Please review my draft and give me some friendly improvement tips.",
    config: { systemInstruction: systemInstructions },
  });

  return response.text;
}

export async function conductMasteryInteraction(draft: string, history: { role: 'user' | 'ai', content: string }[], assignment: string) {
  const systemInstructions = `
    You are a friendly study coach. The student has finished their draft—awesome!
    
    Assignment Context: ${assignment}
    Full Draft:
    ${draft}
    
    Let's have a quick, supportive chat to help them reflect on their logic.
    
    Guidelines:
    - Start by pointing out a part of their draft that you really liked!
    - Ask a friendly, curious question that helps them explain the "why" behind their thinking.
    - If they're doing great, keep the ball rolling with another quick thought.
    - If they seem a bit stuck, give them a helpful nudge or a hint.
    - Keep it short and sweet (under 100 words).
    - Use a warm, encouraging, conversational tone—like you're actually rooting for them (because you are!).
    
    CRITICAL: This is about tagging along on their reflection, not lecturing them.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview", 
    contents: history.length === 0 ? "Initiate mastery dialogue." : history.map(m => ({ role: m.role === 'ai' ? 'model' : 'user', parts: [{ text: m.content }] })),
    config: { systemInstruction: systemInstructions },
  });

  return response.text;
}

export async function explainConcept(question: string, correctAnswer: string, assignment: string) {
  const prompt = `
    The student is wondering about this question: "${question}"
    The core idea is: "${correctAnswer}"
    
    Context:
    Assignment: ${assignment}
    
    Explain it in a super clear, friendly way! Don't just give the answer away—instead, help them understand the "how" and "why" so it clicks for them. Use a warm tone.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
  });

  return response.text;
}

