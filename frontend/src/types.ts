export type UserResponse = {
  id: number
  email: string
  full_name: string
}

export type AuthResponse = {
  access_token: string
  token_type: string
  user: UserResponse
}

export type ProtectedResponse = {
  message: string
  user: UserResponse
}

export type Todo = {
  id: number
  title: string
  completed: boolean
  created_at: string
}
