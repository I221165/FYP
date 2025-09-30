import React from 'react'
import { motion } from 'framer-motion'
import { CheckCircle, Target, Users, Award } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/Card'

const About: React.FC = () => {
  const stats = [
    { icon: Target, label: 'Projects Completed', value: '50+' },
    { icon: Users, label: 'Happy Clients', value: '100+' },
    { icon: Award, label: 'Awards Won', value: '15+' },
    { icon: CheckCircle, label: 'Success Rate', value: '99%' },
  ]

  const features = [
    'Modern React with TypeScript',
    'Responsive Design Principles',
    'Performance Optimization',
    'Accessibility Standards',
    'SEO Best Practices',
    'Cross-browser Compatibility',
  ]

  return (
    <section id="about" className="section-padding bg-white">
      <div className="container">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          {/* Content */}
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
          >
            <div className="space-y-6">
              <div>
                <span className="text-primary-600 font-semibold text-sm uppercase tracking-wide">
                  About Me
                </span>
                <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mt-2">
                  Passionate Developer & Designer
                </h2>
              </div>
              
              <p className="text-lg text-gray-600 leading-relaxed">
                I'm a dedicated full-stack developer with a passion for creating beautiful, 
                functional, and user-centered digital experiences. With expertise in modern 
                web technologies, I bring ideas to life through clean code and thoughtful design.
              </p>
              
              <p className="text-gray-600 leading-relaxed">
                My approach combines technical excellence with creative problem-solving, 
                ensuring every project meets the highest standards of quality and performance.
              </p>

              {/* Features List */}
              <div className="grid grid-cols-2 gap-3">
                {features.map((feature, index) => (
                  <motion.div
                    key={feature}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: index * 0.1 }}
                    viewport={{ once: true }}
                    className="flex items-center space-x-3"
                  >
                    <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
                    <span className="text-gray-700">{feature}</span>
                  </motion.div>
                ))}
              </div>

              {/* CTA */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.6 }}
                viewport={{ once: true }}
                className="pt-4"
              >
                <button className="inline-flex items-center text-primary-600 hover:text-primary-700 font-semibold transition-colors">
                  Learn More About My Journey
                  <svg className="w-4 h-4 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                  </svg>
                </button>
              </motion.div>
            </div>
          </motion.div>

          {/* Stats Cards */}
          <motion.div
            initial={{ opacity: 0, x: 50 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className="grid grid-cols-2 gap-6"
          >
            {stats.map((stat, index) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: index * 0.1 }}
                viewport={{ once: true }}
              >
                <Card className="text-center p-6 card-hover">
                  <CardContent className="p-0">
                    <div className="flex justify-center mb-4">
                      <div className="p-3 bg-primary-100 rounded-full">
                        <stat.icon className="w-6 h-6 text-primary-600" />
                      </div>
                    </div>
                    <div className="text-3xl font-bold text-gray-900 mb-2">
                      {stat.value}
                    </div>
                    <div className="text-sm text-gray-600">
                      {stat.label}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  )
}

export default About



<<<<<<< HEAD





=======
>>>>>>> cbd5ae1 (frontend updated)
