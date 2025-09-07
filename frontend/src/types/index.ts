export interface User {
  id: string
  name: string
  email: string
  avatar?: string
  role: 'admin' | 'user' | 'moderator'
  createdAt: Date
}

export interface Project {
  id: string
  title: string
  description: string
  image?: string
  tags: string[]
  status: 'active' | 'completed' | 'archived'
  createdAt: Date
  updatedAt: Date
}

export interface NavItem {
  label: string
  href: string
  icon?: React.ComponentType<any>
  children?: NavItem[]
}

export interface Feature {
  icon: React.ComponentType<any>
  title: string
  description: string
}

export interface Testimonial {
  id: string
  name: string
  role: string
  company: string
  content: string
  avatar?: string
  rating: number
}

export interface FAQ {
  id: string
  question: string
  answer: string
}

