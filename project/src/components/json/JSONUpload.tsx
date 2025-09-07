import React, { useState, useCallback } from 'react';
import { Upload, FileText, X, CheckCircle, Code } from 'lucide-react';
import { Button } from '../ui/Button';
import { Card, CardContent, CardHeader } from '../ui/Card';
import { parseJSONQuestions } from '../../utils/jsonParser';
import { Question } from '../../types';

interface JSONUploadProps {
  onQuestionsExtracted: (questions: Question[]) => void;
}

export const JSONUpload: React.FC<JSONUploadProps> = ({ onQuestionsExtracted }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [extractedQuestions, setExtractedQuestions] = useState<Question[]>([]);
  const [jsonPreview, setJsonPreview] = useState<string>('');

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const files = Array.from(e.dataTransfer.files);
    const jsonFile = files.find(file => 
      file.type === 'application/json' || file.name.endsWith('.json')
    );
    
    if (jsonFile) {
      setUploadedFile(jsonFile);
      processFile(jsonFile);
    }
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && (file.type === 'application/json' || file.name.endsWith('.json'))) {
      setUploadedFile(file);
      processFile(file);
    }
  };

  const processFile = async (file: File) => {
    setIsProcessing(true);
    try {
      // Show JSON preview
      const fileContent = await file.text();
      const jsonData = JSON.parse(fileContent);
      setJsonPreview(JSON.stringify(jsonData, null, 2).substring(0, 500) + '...');
      
      // Generate questions
      const questions = await parseJSONQuestions(file);
      setExtractedQuestions(questions);
      onQuestionsExtracted(questions);
    } catch (error) {
      console.error('Error processing JSON:', error);
      alert(error instanceof Error ? error.message : 'Error processing JSON file');
    } finally {
      setIsProcessing(false);
    }
  };

  const removeFile = () => {
    setUploadedFile(null);
    setExtractedQuestions([]);
    setJsonPreview('');
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <h3 className="text-lg font-semibold text-gray-900">Upload JSON Data</h3>
          <p className="text-sm text-gray-600">
            Upload any JSON file and we'll analyze the content to generate relevant quiz questions
          </p>
        </CardHeader>
        <CardContent>
          {!uploadedFile ? (
            <div
              className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors duration-200 ${
                isDragging
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-300 hover:border-gray-400'
              }`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h4 className="text-lg font-medium text-gray-900 mb-2">
                Drop your JSON file here, or click to browse
              </h4>
              <p className="text-sm text-gray-600 mb-4">
                Supports JSON files up to 5MB
              </p>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleFileSelect}
                className="hidden"
                id="json-upload"
              />
              <label htmlFor="json-upload">
                <Button as="span" className="cursor-pointer">
                  Choose File
                </Button>
              </label>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div className="flex items-center space-x-3">
                  <Code className="w-8 h-8 text-blue-600" />
                  <div>
                    <p className="font-medium text-gray-900">{uploadedFile.name}</p>
                    <p className="text-sm text-gray-600">
                      {(uploadedFile.size / 1024).toFixed(2)} KB
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  {isProcessing ? (
                    <div className="flex items-center space-x-2 text-blue-600">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                      <span className="text-sm">Processing...</span>
                    </div>
                  ) : extractedQuestions.length > 0 ? (
                    <div className="flex items-center space-x-2 text-green-600">
                      <CheckCircle className="w-4 h-4" />
                      <span className="text-sm">{extractedQuestions.length} questions generated</span>
                    </div>
                  ) : null}
                  <Button
                    onClick={removeFile}
                    variant="ghost"
                    size="sm"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              {jsonPreview && (
                <div className="p-4 bg-gray-900 rounded-lg">
                  <h4 className="text-sm font-medium text-gray-300 mb-2">JSON Preview:</h4>
                  <pre className="text-xs text-green-400 font-mono overflow-x-auto">
                    {jsonPreview}
                  </pre>
                </div>
              )}

              {extractedQuestions.length > 0 && (
                <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                  <h4 className="font-medium text-green-900 mb-2">
                    Successfully analyzed JSON and generated {extractedQuestions.length} relevant questions!
                  </h4>
                  <p className="text-sm text-green-700">
                    Questions have been generated based on the JSON content and structure. You can review and edit them before creating your quiz.
                  </p>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
      
      {/* JSON Analysis Info */}
      <Card>
        <CardHeader>
          <h3 className="text-lg font-semibold text-gray-900">How JSON Analysis Works</h3>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h4 className="font-medium text-gray-900 mb-2">Question Extraction</h4>
              <ul className="text-sm text-gray-600 space-y-1">
                <li>• Extracts MCQ questions directly from JSON</li>
                <li>• Supports multiple JSON question formats</li>
                <li>• Validates question structure and options</li>
                <li>• Preserves original question content</li>
              </ul>
            </div>
            <div>
              <h4 className="font-medium text-gray-900 mb-2">Supported Formats</h4>
              <ul className="text-sm text-gray-600 space-y-1">
                <li>• Standard MCQ format with options array</li>
                <li>• True/False questions</li>
                <li>• Questions with explanations/hints</li>
                <li>• Flexible property naming support</li>
              </ul>
            </div>
          </div>
          <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <p className="text-sm text-blue-800">
              <strong>Tip:</strong> Upload JSON files containing MCQ questions in standard format. The system will 
              automatically detect and extract questions from various JSON structures and property names.
            </p>
          </div>
          
          <div className="mt-4">
            <h4 className="font-medium text-gray-900 mb-2">Sample JSON Question Format</h4>
            <pre className="text-xs bg-gray-100 p-3 rounded-lg overflow-x-auto">
{`{
  "questions": [
    {
      "question": "What is the capital of France?",
      "options": ["London", "Berlin", "Paris", "Madrid"],
      "correctAnswer": 2,
      "points": 1,
      "explanation": "Paris is the capital city of France."
    },
    {
      "text": "JavaScript is a programming language",
      "choices": ["True", "False"],
      "correct": 0,
      "marks": 2
    }
  ]
}`}
            </pre>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};