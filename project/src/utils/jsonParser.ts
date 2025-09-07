import { Question } from '../types';

// Extract MCQ questions directly from JSON file
export const parseJSONQuestions = async (file: File): Promise<Question[]> => {
  // Validate file type
  if (file.type !== 'application/json' && !file.name.endsWith('.json')) {
    throw new Error('Please upload a valid JSON file');
  }

  // Validate file size (5MB limit)
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('File size must be less than 5MB');
  }

  try {
    // Read file content
    const fileContent = await file.text();
    
    // Parse JSON content
    const jsonData = JSON.parse(fileContent);
    
    // Extract questions from JSON
    const questions = extractQuestionsFromJSON(jsonData);
    
    if (questions.length === 0) {
      throw new Error('No valid MCQ questions found in the JSON file. Please ensure your JSON contains questions in the expected format.');
    }
    
    return questions;
  } catch (error) {
    console.error('Error parsing JSON:', error);
    if (error instanceof SyntaxError) {
      throw new Error('Invalid JSON format. Please ensure your file contains valid JSON data.');
    }
    throw error;
  }
};

// Extract questions directly from JSON structure
const extractQuestionsFromJSON = (jsonData: any): Question[] => {
  const questions: Question[] = [];
  
  // Try different possible JSON structures for questions
  const extractedQuestions = findQuestionsInObject(jsonData);
  
  // Convert to our Question format
  extractedQuestions.forEach((q, index) => {
    const question = convertToQuestionFormat(q, index);
    if (question) {
      questions.push(question);
    }
  });
  
  return questions;
};

// Recursively find questions in JSON object
const findQuestionsInObject = (obj: any, path: string = ''): any[] => {
  const questions: any[] = [];
  
  if (Array.isArray(obj)) {
    // If it's an array, check each item
    obj.forEach((item, index) => {
      if (isValidQuestion(item)) {
        questions.push(item);
      } else {
        // Recursively search in nested objects/arrays
        questions.push(...findQuestionsInObject(item, `${path}[${index}]`));
      }
    });
  } else if (typeof obj === 'object' && obj !== null) {
    // Check if this object itself is a question
    if (isValidQuestion(obj)) {
      questions.push(obj);
    } else {
      // Look for common question array keys
      const questionKeys = ['questions', 'mcqs', 'quiz', 'items', 'data', 'content'];
      
      for (const key of questionKeys) {
        if (obj[key] && Array.isArray(obj[key])) {
          questions.push(...findQuestionsInObject(obj[key], `${path}.${key}`));
        }
      }
      
      // Also search in all other properties
      Object.keys(obj).forEach(key => {
        if (!questionKeys.includes(key.toLowerCase())) {
          questions.push(...findQuestionsInObject(obj[key], `${path}.${key}`));
        }
      });
    }
  }
  
  return questions;
};

// Check if an object represents a valid question
const isValidQuestion = (obj: any): boolean => {
  if (typeof obj !== 'object' || obj === null) {
    return false;
  }
  
  // Check for required question properties
  const hasQuestion = obj.question || obj.text || obj.title || obj.prompt;
  const hasOptions = obj.options || obj.choices || obj.answers;
  const hasCorrectAnswer = obj.correctAnswer !== undefined || 
                          obj.correct !== undefined || 
                          obj.answer !== undefined ||
                          obj.correctOption !== undefined;
  
  return !!(hasQuestion && hasOptions && hasCorrectAnswer);
};

// Convert various JSON question formats to our standard format
const convertToQuestionFormat = (questionObj: any, index: number): Question | null => {
  try {
    // Extract question text
    const questionText = questionObj.question || 
                        questionObj.text || 
                        questionObj.title || 
                        questionObj.prompt || 
                        `Question ${index + 1}`;
    
    // Extract options
    let options: string[] = [];
    if (questionObj.options) {
      options = Array.isArray(questionObj.options) ? questionObj.options : [];
    } else if (questionObj.choices) {
      options = Array.isArray(questionObj.choices) ? questionObj.choices : [];
    } else if (questionObj.answers) {
      options = Array.isArray(questionObj.answers) ? questionObj.answers : [];
    }
    
    // Ensure we have at least 2 options for MCQ
    if (options.length < 2) {
      return null;
    }
    
    // Extract correct answer
    let correctAnswer: number = 0;
    if (typeof questionObj.correctAnswer === 'number') {
      correctAnswer = questionObj.correctAnswer;
    } else if (typeof questionObj.correct === 'number') {
      correctAnswer = questionObj.correct;
    } else if (typeof questionObj.answer === 'number') {
      correctAnswer = questionObj.answer;
    } else if (typeof questionObj.correctOption === 'number') {
      correctAnswer = questionObj.correctOption;
    } else if (typeof questionObj.correctAnswer === 'string') {
      // If correct answer is a string, find its index in options
      const answerIndex = options.findIndex(option => 
        option.toLowerCase() === questionObj.correctAnswer.toLowerCase()
      );
      correctAnswer = answerIndex >= 0 ? answerIndex : 0;
    }
    
    // Ensure correct answer is within valid range
    if (correctAnswer < 0 || correctAnswer >= options.length) {
      correctAnswer = 0;
    }
    
    // Extract points (default to 1 if not specified)
    const points = questionObj.points || questionObj.marks || questionObj.score || 1;
    
    // Extract explanation (optional)
    const explanation = questionObj.explanation || questionObj.hint || questionObj.reason;
    
    // Determine question type
    let questionType: Question['type'] = 'mcq';
    if (options.length === 2 && 
        (options.some(opt => opt.toLowerCase().includes('true')) || 
         options.some(opt => opt.toLowerCase().includes('false')))) {
      questionType = 'true-false';
    }
    
    const question: Question = {
      id: generateId(),
      type: questionType,
      question: questionText,
      options: options,
      correctAnswer: correctAnswer,
      points: Math.max(1, Math.floor(points)),
      ...(explanation && { explanation })
    };
    
    return question;
  } catch (error) {
    console.error('Error converting question:', error);
    return null;
  }
};

// Generate unique ID for questions
const generateId = (): string => {
  return Math.random().toString(36).substr(2, 9);
};

// Analyze JSON content to provide insights
export const analyzeJSONContent = (jsonData: any): { 
  totalQuestions: number; 
  questionTypes: string[];
  topics: string[];
} => {
  const questions = findQuestionsInObject(jsonData);
  const questionTypes: string[] = [];
  const topics: string[] = [];
  
  questions.forEach(q => {
    // Analyze question types
    if (q.options || q.choices || q.answers) {
      const optionCount = (q.options || q.choices || q.answers || []).length;
      if (optionCount === 2) {
        questionTypes.push('True/False');
      } else {
        questionTypes.push('Multiple Choice');
      }
    }
    
    // Try to detect topics from question content
    const questionText = (q.question || q.text || '').toLowerCase();
    if (questionText.includes('math') || questionText.includes('calculate')) {
      topics.push('Mathematics');
    } else if (questionText.includes('science') || questionText.includes('physics')) {
      topics.push('Science');
    } else if (questionText.includes('history')) {
      topics.push('History');
    } else if (questionText.includes('programming') || questionText.includes('code')) {
      topics.push('Programming');
    }
  });
  
  return {
    totalQuestions: questions.length,
    questionTypes: [...new Set(questionTypes)],
    topics: [...new Set(topics)]
  };
};