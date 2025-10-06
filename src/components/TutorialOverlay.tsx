import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  X, 
  ArrowRight, 
  ArrowLeft, 
  Upload, 
  MessageCircle, 
  Mic, 
  MicOff,
  FileText,
  Bot,
  Lightbulb,
  CheckCircle
} from 'lucide-react'

interface TutorialStep {
  id: string
  title: string
  description: string
  targetElement: string
  position: 'top' | 'bottom' | 'left' | 'right'
  action?: 'click' | 'upload' | 'type' | 'speak'
  highlight?: boolean
}

interface TutorialOverlayProps {
  isActive: boolean
  onComplete: () => void
  onSkip: () => void
  language: 'en' | 'ur'
  setSelectedLanguage: (language: 'en' | 'ur') => void
}

const TutorialOverlay: React.FC<TutorialOverlayProps> = ({ 
  isActive, 
  onComplete, 
  onSkip, 
  language,
  setSelectedLanguage
}) => {
  const [currentStep, setCurrentStep] = useState(0)
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set())
  const [overlayStyle, setOverlayStyle] = useState<React.CSSProperties>({})

  // Debug log
  useEffect(() => {
    console.log('TutorialOverlay - isActive:', isActive)
    console.log('TutorialOverlay - language:', language)
  }, [isActive, language])

  const tutorialSteps: TutorialStep[] = [
    {
      id: 'language-selection',
      title: 'Choose Your Language / اپنی زبان منتخب کریں',
      description: 'Please select your preferred language for the tutorial. / برائے کرم ٹیوٹوریل کے لیے اپنی پسندیدہ زبان منتخب کریں۔',
      targetElement: 'language-selection',
      position: 'bottom'
    },
    {
      id: 'welcome',
      title: language === 'en' ? 'Welcome to EasyLearnAI!' : 'EasyLearnAI میں خوش آمدید!',
      description: language === 'en' 
        ? 'Let\'s take a quick tour to help you get started with AI-powered learning.'
        : 'آئیے AI سے چلنے والی تعلیم کے ساتھ شروع کرنے میں آپ کی مدد کے لیے ایک مختصر دورہ کریں۔',
      targetElement: 'tutorial-welcome',
      position: 'bottom'
    },
    {
      id: 'upload-documents',
      title: language === 'en' ? 'Upload Your Documents' : 'اپنی دستاویزات اپ لوڈ کریں',
      description: language === 'en'
        ? 'Click here to upload PDF, Word, or text files. Our AI will analyze them to create personalized quizzes.'
        : 'PDF، Word، یا ٹیکسٹ فائلز اپ لوڈ کرنے کے لیے یہاں کلک کریں۔ ہماری AI ان کا تجزیہ کرے گی اور ذاتی کوئز بنائے گی۔',
      targetElement: 'upload-area',
      position: 'right',
      action: 'upload',
      highlight: true
    },
    {
      id: 'ask-questions',
      title: language === 'en' ? 'Ask Questions' : 'سوالات پوچھیں',
      description: language === 'en'
        ? 'Type your questions here. Our AI will answer based on your uploaded documents or general knowledge.'
        : 'یہاں اپنے سوالات ٹائپ کریں۔ ہماری AI آپ کی اپ لوڈ شدہ دستاویزات یا عمومی علم کی بنیاد پر جواب دے گی۔',
      targetElement: 'question-input-container',
      position: 'right',
      action: 'type'
    },
    {
      id: 'voice-input',
      title: language === 'en' ? 'Try Voice Input' : 'وائس ان پٹ آزمائیں',
      description: language === 'en'
        ? 'Click the microphone to ask questions using your voice. Perfect for hands-free learning!'
        : 'سوالات پوچھنے کے لیے مائیکروفون پر کلک کریں۔ ہینڈز فری سیکھنے کے لیے بہترین!',
      targetElement: 'voice-button',
      position: 'right',
      action: 'speak',
      highlight: true
    },
    {
      id: 'language-toggle',
      title: language === 'en' ? 'Switch Languages' : 'زبانیں تبدیل کریں',
      description: language === 'en'
        ? 'Toggle between English and Urdu anytime. Ask questions in any language!'
        : 'کسی بھی وقت انگریزی اور اردو کے درمیان تبدیل کریں۔ کسی بھی زبان میں سوالات پوچھیں!',
      targetElement: 'language-toggle',
      position: 'bottom'
    },
    {
      id: 'completion',
      title: language === 'en' ? 'You\'re All Set!' : 'آپ تیار ہیں!',
      description: language === 'en'
        ? 'Great! You\'ve learned the basics. Start exploring and enjoy your AI-powered learning journey!'
        : 'بہترین! آپ نے بنیادی باتیں سیکھ لی ہیں۔ تلاش شروع کریں اور اپنے AI سے چلنے والے تعلیمی سفر سے لطف اٹھائیں!',
      targetElement: 'tutorial-completion',
      position: 'bottom'
    }
  ]

  const currentStepData = tutorialSteps[currentStep]

  // Update overlay position based on target element
  useEffect(() => {
    if (!isActive || !currentStepData) return

    const targetElement = document.querySelector(`[data-tutorial="${currentStepData.targetElement}"]`)
    if (targetElement) {
      const rect = targetElement.getBoundingClientRect()
      const scrollTop = window.pageYOffset || document.documentElement.scrollTop
      const scrollLeft = window.pageXOffset || document.documentElement.scrollLeft

      let top = rect.top + scrollTop
      let left = rect.left + scrollLeft
      let width = rect.width
      let height = rect.height

      // Add padding for better visibility
      const padding = 12
      top -= padding
      left -= padding
      width += padding * 2
      height += padding * 2

      setOverlayStyle({
        position: 'absolute',
        top: `${top}px`,
        left: `${left}px`,
        width: `${width}px`,
        height: `${height}px`,
        zIndex: 1000,
        pointerEvents: 'none'
      })

      // Add a more noticeable bounce animation to the target element
      targetElement.style.transition = 'all 0.3s ease'
      targetElement.style.transform = 'scale(1.08)'
      targetElement.style.boxShadow = '0 0 20px rgba(77, 105, 177, 0.4)'
      targetElement.style.zIndex = '1002'
      
      return () => {
        // Clean up animation when component unmounts
        if (targetElement) {
          targetElement.style.transform = 'scale(1)'
          targetElement.style.boxShadow = ''
          targetElement.style.zIndex = ''
        }
      }
    }
  }, [currentStep, isActive, currentStepData])

  const nextStep = () => {
    setCompletedSteps(prev => new Set([...prev, currentStep]))
    
    if (currentStep < tutorialSteps.length - 1) {
      setCurrentStep(currentStep + 1)
    } else {
      onComplete()
    }
  }

  const previousStep = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1)
    }
  }

  const getTooltipPosition = () => {
    if (!currentStepData) return {}
    
    const targetElement = document.querySelector(`[data-tutorial="${currentStepData.targetElement}"]`)
    if (!targetElement) return {}

    const rect = targetElement.getBoundingClientRect()
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop
    const scrollLeft = window.pageXOffset || document.documentElement.scrollLeft
    const windowWidth = window.innerWidth
    const windowHeight = window.innerHeight

    let top = rect.top + scrollTop
    let left = rect.left + scrollLeft
    let tooltipWidth = Math.min(384, windowWidth - 40) // Responsive width with 20px margin
    let tooltipHeight = 320 // Estimated height

    // Position tooltip to the RIGHT of the target element for better UX
    let finalTop = top + rect.height / 2 - tooltipHeight / 2 // Center vertically with the element
    let finalLeft = left + rect.width + 20 // 20px gap to the right of the element

    // If there's not enough space on the right, try left side
    if (finalLeft + tooltipWidth > windowWidth - 20) {
      finalLeft = left - tooltipWidth - 20 // Position to the left
      
      // If still not enough space, position above
      if (finalLeft < 20) {
        finalLeft = Math.max(20, Math.min(left + rect.width / 2 - tooltipWidth / 2, windowWidth - tooltipWidth - 20))
        finalTop = Math.max(20, top - tooltipHeight - 20)
        
        // If not enough space above, position below
        if (finalTop < 20) {
          finalTop = top + rect.height + 20
        }
      }
    }

    // Ensure tooltip stays within screen bounds
    finalTop = Math.max(20, Math.min(finalTop, windowHeight - tooltipHeight - 20))
    finalLeft = Math.max(20, Math.min(finalLeft, windowWidth - tooltipWidth - 20))

    return {
      position: 'absolute',
      top: `${finalTop}px`,
      left: `${finalLeft}px`,
      zIndex: 1001
    }
  }

  if (!isActive) return null

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[999] bg-black/20"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Highlighted Element Overlay */}
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          style={overlayStyle}
          className="bg-[#4D69B1]/20 border-4 border-[#4D69B1] rounded-lg shadow-2xl shadow-[#4D69B1]/50"
        >
          {/* Pulsing animation for better visibility */}
          <motion.div
            animate={{ 
              scale: [1, 1.08, 1],
              opacity: [0.3, 0.6, 0.3]
            }}
            transition={{ duration: 2, repeat: Infinity }}
            className="w-full h-full bg-[#4D69B1]/20 rounded-lg"
          />
          
          {/* Additional glow effect */}
          <motion.div
            animate={{ 
              scale: [1, 1.2, 1],
              opacity: [0.1, 0.3, 0.1]
            }}
            transition={{ duration: 2.5, repeat: Infinity, delay: 0.5 }}
            className="absolute inset-0 bg-[#4D69B1]/30 rounded-lg"
          />
        </motion.div>

        {/* Tooltip */}
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          style={getTooltipPosition()}
          className="bg-white rounded-2xl shadow-2xl border border-gray-200 max-w-sm p-6 relative"
        >
          {/* Arrow pointing to target element - Dynamic positioning */}
          {(() => {
            const targetElement = document.querySelector(`[data-tutorial="${currentStepData.targetElement}"]`)
            if (!targetElement) return null
            
            const rect = targetElement.getBoundingClientRect()
            const tooltipRect = {
              top: parseInt(getTooltipPosition().top || '0'),
              left: parseInt(getTooltipPosition().left || '0'),
              width: Math.min(384, window.innerWidth - 40),
              height: 320
            }
            
            // Determine arrow position based on tooltip position relative to target
            const isRight = tooltipRect.left > rect.left + rect.width
            const isLeft = tooltipRect.left + tooltipRect.width < rect.left
            const isAbove = tooltipRect.top + tooltipRect.height < rect.top
            const isBelow = tooltipRect.top > rect.top + rect.height
            
            if (isRight) {
              // Tooltip is on the right, arrow points left
              return (
                <motion.div
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.2 }}
                  className="absolute left-[-8px] top-1/2 transform -translate-y-1/2 w-4 h-4 bg-white border-l border-t border-gray-200 rotate-45"
                />
              )
            } else if (isLeft) {
              // Tooltip is on the left, arrow points right
              return (
                <motion.div
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.2 }}
                  className="absolute right-[-8px] top-1/2 transform -translate-y-1/2 w-4 h-4 bg-white border-r border-b border-gray-200 rotate-45"
                />
              )
            } else if (isAbove) {
              // Tooltip is above, arrow points down
              return (
                <motion.div
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.2 }}
                  className="absolute bottom-[-8px] left-1/2 transform -translate-x-1/2 w-4 h-4 bg-white border-r border-b border-gray-200 rotate-45"
                />
              )
            } else {
              // Tooltip is below, arrow points up
              return (
                <motion.div
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.2 }}
                  className="absolute top-[-8px] left-1/2 transform -translate-x-1/2 w-4 h-4 bg-white border-l border-t border-gray-200 rotate-45"
                />
              )
            }
          })()}
          {/* Progress Indicator */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-2">
              {tutorialSteps.map((_, index) => (
                <div
                  key={index}
                  className={`w-2 h-2 rounded-full transition-colors ${
                    index === currentStep 
                      ? 'bg-[#4D69B1]' 
                      : completedSteps.has(index)
                        ? 'bg-green-500'
                        : 'bg-gray-300'
                  }`}
                />
              ))}
            </div>
            <button
              onClick={onSkip}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Step Icon */}
          <div className="flex items-center space-x-3 mb-4">
            <div className="w-10 h-10 bg-[#4D69B1]/10 rounded-xl flex items-center justify-center">
              {currentStep === 0 && <Lightbulb className="w-5 h-5 text-[#4D69B1]" />}
              {currentStep === 1 && <Upload className="w-5 h-5 text-[#4D69B1]" />}
              {currentStep === 2 && <MessageCircle className="w-5 h-5 text-[#4D69B1]" />}
              {currentStep === 3 && <Mic className="w-5 h-5 text-[#4D69B1]" />}
              {currentStep === 4 && <Bot className="w-5 h-5 text-[#4D69B1]" />}
              {currentStep === 5 && <CheckCircle className="w-5 h-5 text-[#4D69B1]" />}
            </div>
            <h3 className="text-lg font-semibold text-[#272727]">
              {currentStepData.title}
            </h3>
          </div>

          {/* Language Selection Interface */}
          {currentStepData.id === 'language-selection' ? (
            <div className="mb-6">
              <div className="grid grid-cols-2 gap-4">
                <motion.button
                  onClick={() => {
                    setSelectedLanguage('en')
                    nextStep()
                  }}
                  className="p-4 border-2 border-gray-200 rounded-lg hover:border-[#4D69B1] hover:bg-[#4D69B1]/5 transition-all"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <div className="text-center">
                    <div className="text-2xl mb-2">🇺🇸</div>
                    <div className="font-medium text-gray-900">English</div>
                    <div className="text-sm text-gray-500">Start tutorial in English</div>
                  </div>
                </motion.button>
                
                <motion.button
                  onClick={() => {
                    setSelectedLanguage('ur')
                    nextStep()
                  }}
                  className="p-4 border-2 border-gray-200 rounded-lg hover:border-[#4D69B1] hover:bg-[#4D69B1]/5 transition-all"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <div className="text-center">
                    <div className="text-2xl mb-2">🇵🇰</div>
                    <div className="font-medium text-gray-900">اردو</div>
                    <div className="text-sm text-gray-500">اردو میں ٹیوٹوریل شروع کریں</div>
                  </div>
                </motion.button>
              </div>
            </div>
          ) : (
            /* Regular Description */
            <p className="text-gray-600 mb-6 leading-relaxed" dir={language === 'ur' ? 'rtl' : 'ltr'}>
              {currentStepData.description}
            </p>
          )}

          {/* Action Hint */}
          {currentStepData.action && (
            <div className="bg-[#4D69B1]/10 rounded-lg p-3 mb-6">
              <div className="flex items-center space-x-2 text-[#4D69B1]">
                {currentStepData.action === 'upload' && <Upload className="w-4 h-4" />}
                {currentStepData.action === 'type' && <MessageCircle className="w-4 h-4" />}
                {currentStepData.action === 'speak' && <Mic className="w-4 h-4" />}
                <span className="text-sm font-medium">
                  {language === 'en' 
                    ? `Click to ${currentStepData.action}`
                    : currentStepData.action === 'upload' ? 'اپ لوڈ کرنے کے لیے کلک کریں'
                    : currentStepData.action === 'type' ? 'ٹائپ کرنے کے لیے کلک کریں'
                    : 'بولنے کے لیے کلک کریں'
                  }
                </span>
              </div>
            </div>
          )}

          {/* Navigation */}
          {currentStepData.id !== 'language-selection' && (
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                {currentStep > 1 && ( // Skip previous for language selection
                  <motion.button
                    onClick={previousStep}
                    className="flex items-center space-x-2 px-4 py-2 text-gray-600 hover:text-[#4D69B1] hover:bg-[#4D69B1]/10 rounded-lg transition-colors"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span className="text-sm font-medium">
                      {language === 'en' ? 'Previous' : 'پچھلا'}
                    </span>
                  </motion.button>
                )}
              </div>

              <div className="flex items-center space-x-2">
                {currentStep === tutorialSteps.length - 1 ? (
                  <motion.button
                    onClick={onComplete}
                    className="flex items-center space-x-2 px-6 py-2 bg-[#4D69B1] text-white rounded-lg hover:bg-[#3A5A9A] transition-colors"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <CheckCircle className="w-4 h-4" />
                    <span className="text-sm font-medium">
                      {language === 'en' ? 'Get Started!' : 'شروع کریں!'}
                    </span>
                  </motion.button>
                ) : (
                  <motion.button
                    onClick={nextStep}
                    className="flex items-center space-x-2 px-6 py-2 bg-[#4D69B1] text-white rounded-lg hover:bg-[#3A5A9A] transition-colors"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <span className="text-sm font-medium">
                      {language === 'en' ? 'Next' : 'اگلا'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </motion.button>
                )}
              </div>
            </div>
          )}

          {/* Skip Option */}
          <div className="mt-4 text-center">
            <button
              onClick={onSkip}
              className="text-sm text-gray-500 hover:text-gray-700 transition-colors"
            >
              {language === 'en' ? 'Skip tutorial' : 'ٹیوٹوریل چھوڑیں'}
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}

export default TutorialOverlay
