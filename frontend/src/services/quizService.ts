// Quiz Service for Backend Integration
export interface QuizRequest {
  documents?: File[]
  topic?: string
  quizType: 'document' | 'topic' | 'general'
  language: 'en' | 'ur'
  questionCount: number
}

export interface QuizQuestion {
  id: string
  type: 'mcq' | 'short'
  question: string
  options?: string[]
  correctAnswer: string
  marks: number
  explanation?: string
}

export interface QuizSubmission {
  quizId: string
  answers: {
    questionId: string
    answer: string
  }[]
}

export interface QuizResult {
  quizId: string
  totalQuestions: number
  correctAnswers: number
  totalMarks: number
  obtainedMarks: number
  percentage: number
  breakdown: {
    mcq: { correct: number, total: number, marks: number }
    short: { correct: number, total: number, marks: number }
  }
  detailedResults: {
    questionId: string
    isCorrect: boolean
    userAnswer: string
    correctAnswer: string
    marksObtained: number
    explanation?: string
  }[]
}

class QuizService {
  private baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:8000/api'

  // Generate Quiz from Backend
  async generateQuiz(request: QuizRequest): Promise<QuizQuestion[]> {
    const formData = new FormData()
    
    // Add documents if provided
    if (request.documents) {
      request.documents.forEach((doc, index) => {
        formData.append(`document_${index}`, doc)
      })
    }
    
    // Add other parameters
    formData.append('topic', request.topic || '')
    formData.append('quizType', request.quizType)
    formData.append('language', request.language)
    formData.append('questionCount', request.questionCount.toString())

    const response = await fetch(`${this.baseUrl}/quiz/generate`, {
      method: 'POST',
      body: formData,
      headers: {
        'Authorization': `Bearer ${localStorage.getItem('token')}`
      }
    })

    if (!response.ok) {
      throw new Error('Failed to generate quiz')
    }

    return await response.json()
  }

  // Submit Quiz for Grading
  async submitQuiz(submission: QuizSubmission): Promise<QuizResult> {
    const response = await fetch(`${this.baseUrl}/quiz/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('token')}`
      },
      body: JSON.stringify(submission)
    })

    if (!response.ok) {
      throw new Error('Failed to submit quiz')
    }

    return await response.json()
  }

  // Get Quiz by ID (for resuming)
  async getQuiz(quizId: string): Promise<QuizQuestion[]> {
    const response = await fetch(`${this.baseUrl}/quiz/${quizId}`, {
      headers: {
        'Authorization': `Bearer ${localStorage.getItem('token')}`
      }
    })

    if (!response.ok) {
      throw new Error('Failed to fetch quiz')
    }

    return await response.json()
  }

  // Save Progress (for draft saving)
  async saveProgress(quizId: string, answers: any): Promise<void> {
    await fetch(`${this.baseUrl}/quiz/${quizId}/progress`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('token')}`
      },
      body: JSON.stringify({ answers })
    })
  }
}

export const quizService = new QuizService()


