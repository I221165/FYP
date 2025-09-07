# Backend API Specification for Quiz System

## 📋 **API Endpoints**

### 1. **Generate Quiz**
```
POST /api/quiz/generate
Content-Type: multipart/form-data
Authorization: Bearer <token>
```

**Request Body:**
- `documents[]`: Uploaded files (PDF, DOC, TXT, etc.)
- `topic`: String (optional, for topic-specific quizzes)
- `quizType`: "document" | "topic" | "general"
- `language`: "en" | "ur"
- `questionCount`: Number (default: 10)

**Response:**
```json
{
  "quizId": "uuid",
  "questions": [
    {
      "id": "q1",
      "type": "mcq",
      "question": "Which of the following is...",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": "Option B",
      "marks": 1,
      "explanation": "This is correct because..."
    },
    {
      "id": "q2",
      "type": "short",
      "question": "Explain the concept of...",
      "correctAnswer": "Expected answer content",
      "marks": 4,
      "explanation": "Key points to include..."
    }
  ]
}
```

### 2. **Submit Quiz**
```
POST /api/quiz/submit
Content-Type: application/json
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "quizId": "uuid",
  "answers": [
    {
      "questionId": "q1",
      "answer": "Option B"
    },
    {
      "questionId": "q2",
      "answer": "User's detailed answer..."
    }
  ]
}
```

**Response:**
```json
{
  "quizId": "uuid",
  "totalQuestions": 10,
  "correctAnswers": 8,
  "totalMarks": 20,
  "obtainedMarks": 16,
  "percentage": 80.0,
  "breakdown": {
    "mcq": { "correct": 6, "total": 7, "marks": 6 },
    "short": { "correct": 2, "total": 3, "marks": 8 }
  },
  "detailedResults": [
    {
      "questionId": "q1",
      "isCorrect": true,
      "userAnswer": "Option B",
      "correctAnswer": "Option B",
      "marksObtained": 1,
      "explanation": "Correct answer explanation"
    }
  ]
}
```

## 🤖 **Backend Implementation Technologies**

### **Recommended Stack:**
1. **Python FastAPI** or **Node.js Express**
2. **OpenAI GPT-4** or **Anthropic Claude** for question generation
3. **Document Processing**: PyPDF2, python-docx, textract
4. **Database**: PostgreSQL or MongoDB
5. **File Storage**: AWS S3 or local storage

### **Question Generation Process:**
```python
# Example Python backend logic
async def generate_quiz(documents, topic, language, question_count):
    # 1. Extract text from documents
    document_text = extract_text_from_files(documents)
    
    # 2. Generate questions using AI
    questions = await ai_service.generate_questions(
        content=document_text,
        topic=topic,
        language=language,
        count=question_count
    )
    
    # 3. Validate and store questions
    validated_questions = validate_questions(questions)
    quiz_id = save_quiz_to_database(validated_questions)
    
    return {"quizId": quiz_id, "questions": validated_questions}
```

### **Answer Grading Process:**
```python
# Example Python backend logic
async def grade_quiz(quiz_id, user_answers):
    # 1. Get original questions
    questions = get_quiz_questions(quiz_id)
    
    # 2. Grade each answer
    detailed_results = []
    for answer in user_answers:
        question = find_question(questions, answer.question_id)
        
        if question.type == "mcq":
            # Exact match for MCQs
            is_correct = answer.answer == question.correct_answer
            marks_obtained = question.marks if is_correct else 0
        else:
            # AI-based grading for short answers
            similarity_score = await ai_service.compare_answers(
                user_answer=answer.answer,
                correct_answer=question.correct_answer
            )
            is_correct = similarity_score > 0.7  # 70% threshold
            marks_obtained = question.marks * similarity_score
        
        detailed_results.append({
            "questionId": answer.question_id,
            "isCorrect": is_correct,
            "userAnswer": answer.answer,
            "correctAnswer": question.correct_answer,
            "marksObtained": marks_obtained,
            "explanation": question.explanation
        })
    
    # 3. Calculate totals
    total_marks = sum(q.marks for q in questions)
    obtained_marks = sum(r["marksObtained"] for r in detailed_results)
    percentage = (obtained_marks / total_marks) * 100
    
    return {
        "quizId": quiz_id,
        "totalQuestions": len(questions),
        "correctAnswers": sum(1 for r in detailed_results if r["isCorrect"]),
        "totalMarks": total_marks,
        "obtainedMarks": obtained_marks,
        "percentage": percentage,
        "detailedResults": detailed_results
    }
```

## 🔄 **Frontend Integration**

### **Updated ComposePage Implementation:**
```typescript
// Replace the current generateQuiz function with:
const generateQuiz = async () => {
  try {
    setIsLoading(true)
    
    const request = {
      documents: uploadedDocs.map(doc => doc.file), // Assuming you store File objects
      topic: quizTopic,
      quizType,
      language: selectedLanguage,
      questionCount: 10
    }
    
    const quizData = await quizService.generateQuiz(request)
    setQuestions(quizData.questions)
    setQuizId(quizData.quizId)
    setQuizStarted(true)
    setTimeLeft(1800)
    
  } catch (error) {
    console.error('Failed to generate quiz:', error)
    // Show error message to user
  } finally {
    setIsLoading(false)
  }
}

// Replace the current submitQuiz function with:
const submitQuiz = async () => {
  try {
    setIsSubmitting(true)
    
    const submission = {
      quizId,
      answers: questions.map(q => ({
        questionId: q.id,
        answer: q.userAnswer || ''
      }))
    }
    
    const result = await quizService.submitQuiz(submission)
    setResult(result)
    setQuizCompleted(true)
    setQuizStarted(false)
    
  } catch (error) {
    console.error('Failed to submit quiz:', error)
    // Show error message to user
  } finally {
    setIsSubmitting(false)
  }
}
```

## 🎯 **Key Benefits of Backend Integration:**

1. **Dynamic Questions**: AI generates unique questions based on document content
2. **Intelligent Grading**: AI evaluates short answers for meaning, not just keywords
3. **Scalability**: Handle multiple users and large documents
4. **Security**: Protect question banks and grading algorithms
5. **Analytics**: Track user performance and question difficulty
6. **Persistence**: Save progress, resume quizzes, historical results

## 🚀 **Implementation Priority:**

1. **Phase 1**: Basic document upload and text extraction
2. **Phase 2**: AI-powered question generation
3. **Phase 3**: Intelligent answer grading
4. **Phase 4**: Advanced analytics and reporting
5. **Phase 5**: Multi-language support and RTL handling

This approach ensures your quiz system is production-ready with proper backend integration! 🎉


