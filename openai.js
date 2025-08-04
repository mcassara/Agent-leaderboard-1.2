// Client-side OpenAI API integration for bonus point calculation
const OPENAI_API_KEY = localStorage.getItem('openai_api_key');

export const calculateAIBonus = async (agentData) => {
  if (!OPENAI_API_KEY) {
    console.warn('OpenAI API key not found. Using fallback calculation.');
    return calculateFallbackBonus(agentData);
  }

  try {
    const prompt = `
You are an AI assistant helping to calculate bonus points for sales agents based on their weekly activity and effort descriptions.

Agent Data:
- Name: ${agentData.name}
- Team: ${agentData.teamName}
- Calls: ${agentData.calls}
- Meetings: ${agentData.meetings}
- Applications: ${agentData.applications}
- Additional Activities: ${agentData.additionalActivities || 'None provided'}
- Challenges Overcome: ${agentData.challengesOvercome || 'None provided'}
- Progress Made: ${agentData.progressMade || 'None provided'}
- Goals for Next Week: ${agentData.goalsNextWeek || 'None provided'}

Please analyze this agent's effort and progress to calculate bonus points (0-50 points) based on:

1. Quality of additional activities described (0-15 points)
2. Evidence of overcoming challenges and problem-solving (0-15 points)
3. Clear progress and business development (0-10 points)
4. Goal-setting and forward-thinking (0-10 points)

Provide your response in this exact JSON format:
{
  "bonus": [number between 0-50],
  "reasoning": "[brief explanation of why this bonus was awarded]",
  "breakdown": {
    "activities": [0-15],
    "challenges": [0-15],
    "progress": [0-10],
    "goals": [0-10]
  }
}

Be fair but encouraging. Reward genuine effort and specific details. Give 0 points only if no meaningful information is provided.
`;

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${OPENAI_API_KEY}`
      },
      body: JSON.stringify({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'You are a helpful assistant that evaluates sales agent performance and provides fair bonus point calculations.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 500,
        temperature: 0.3
      })
    });

    if (!response.ok) {
      console.error(`OpenAI API error: ${response.status}`);
      return calculateFallbackBonus(agentData);
    }

    const data = await response.json();
    const content = data.choices[0].message.content.trim();
    
    // Parse the JSON response
    const result = JSON.parse(content);
    
    // Validate the response structure
    if (typeof result.bonus !== 'number' || result.bonus < 0 || result.bonus > 50) {
      throw new Error('Invalid bonus value from AI');
    }

    return {
      bonus: Math.round(result.bonus),
      reasoning: result.reasoning || 'AI bonus calculated',
      breakdown: result.breakdown || {}
    };

  } catch (error) {
    console.error('Error calculating AI bonus:', error);
    return calculateFallbackBonus(agentData);
  }
};

// Fallback bonus calculation when AI is not available
const calculateFallbackBonus = (agentData) => {
  let bonus = 0;
  let reasoning = 'Calculated using fallback system: ';
  const reasons = [];

  // Check additional activities (0-15 points)
  if (agentData.additionalActivities && agentData.additionalActivities.trim().length > 20) {
    const activityBonus = Math.min(15, Math.floor(agentData.additionalActivities.length / 20));
    bonus += activityBonus;
    reasons.push(`${activityBonus}pts for detailed activities`);
  }

  // Check challenges overcome (0-15 points)
  if (agentData.challengesOvercome && agentData.challengesOvercome.trim().length > 20) {
    const challengeBonus = Math.min(15, Math.floor(agentData.challengesOvercome.length / 20));
    bonus += challengeBonus;
    reasons.push(`${challengeBonus}pts for overcoming challenges`);
  }

  // Check progress made (0-10 points)
  if (agentData.progressMade && agentData.progressMade.trim().length > 15) {
    const progressBonus = Math.min(10, Math.floor(agentData.progressMade.length / 15));
    bonus += progressBonus;
    reasons.push(`${progressBonus}pts for business progress`);
  }

  // Check goals for next week (0-10 points)
  if (agentData.goalsNextWeek && agentData.goalsNextWeek.trim().length > 15) {
    const goalsBonus = Math.min(10, Math.floor(agentData.goalsNextWeek.length / 15));
    bonus += goalsBonus;
    reasons.push(`${goalsBonus}pts for goal setting`);
  }

  // Cap at 50 points
  bonus = Math.min(50, bonus);

  if (reasons.length === 0) {
    reasoning += 'No additional details provided';
  } else {
    reasoning += reasons.join(', ');
  }

  return {
    bonus,
    reasoning,
    breakdown: {
      activities: Math.min(15, agentData.additionalActivities ? Math.floor(agentData.additionalActivities.length / 20) : 0),
      challenges: Math.min(15, agentData.challengesOvercome ? Math.floor(agentData.challengesOvercome.length / 20) : 0),
      progress: Math.min(10, agentData.progressMade ? Math.floor(agentData.progressMade.length / 15) : 0),
      goals: Math.min(10, agentData.goalsNextWeek ? Math.floor(agentData.goalsNextWeek.length / 15) : 0)
    }
  };
};
