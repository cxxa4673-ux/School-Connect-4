// src/services/freeaiService.ts
export interface FreeAIResponse {
  response: string;
  success: boolean;
}

export const freeAI = async (prompt: string): Promise<FreeAIResponse> => {
  return {
    response: "Free AI service is currently unavailable. Please try again later.",
    success: false
  };
};

export default freeAI;
