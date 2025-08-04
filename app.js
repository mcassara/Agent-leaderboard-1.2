import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { Trophy, Calendar, Users, TrendingUp, Clock, Award, Target, Brain, Building2 } from 'lucide-react';
import { format, startOfWeek, parseISO, differenceInDays, addDays, setHours, setMinutes, setSeconds } from 'date-fns';
import { zonedTimeToUtc, utcToZonedTime } from 'date-fns-tz';
import { calculateAIBonus } from './openai.js';

const TIMEZONE = 'America/New_York';

function App() {
  const [activeTab, setActiveTab] = useState('leaderboards');
  const [weeklyAgents, setWeeklyAgents] = useState([]);
  const [monthlyAgents, setMonthlyAgents] = useState([]);
  const [allTimeData, setAllTimeData] = useState([]);
  const [hoveredAgent, setHoveredAgent] = useState(null);
  const [tooltipPosition, setTooltipPosition] = useState({ x: 0, y: 0 });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiStatus, setApiStatus] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    teamName: '',
    calls: '',
    meetings: '',
    applications: '',
    additionalActivities: '',
    challengesOvercome: '',
    progressMade: '',
    goalsNextWeek: ''
  });

  useEffect(() => {
    const savedWeekly = localStorage.getItem('leaderboard-weekly');
    const savedMonthly = localStorage.getItem('leaderboard-monthly');
    const savedAllTime = localStorage.getItem('leaderboard-alltime');
    
    if (savedWeekly) {
      setWeeklyAgents(JSON.parse(savedWeekly));
    }
    
    if (savedMonthly) {
      setMonthlyAgents(JSON.parse(savedMonthly));
    }
    
    if (savedAllTime) {
      setAllTimeData(JSON.parse(savedAllTime));
    }

    checkWeeklyReset();
  }, []);

  useEffect(() => {
    localStorage.setItem('leaderboard-weekly', JSON.stringify(weeklyAgents));
  }, [weeklyAgents]);

  useEffect(() => {
    localStorage.setItem('leaderboard-monthly', JSON.stringify(monthlyAgents));
  }, [monthlyAgents]);

  useEffect(() => {
    localStorage.setItem('leaderboard-alltime', JSON.stringify(allTimeData));
  }, [allTimeData]);

  const checkWeeklyReset = () => {
    const lastReset = localStorage.getItem('last-weekly-reset');
    const now = new Date();
    const estNow = utcToZonedTime(now, TIMEZONE);
    
    if (!lastReset) {
      localStorage.setItem('last-weekly-reset', now.toISOString());
      return;
    }

    const lastResetDate = parseISO(lastReset);
    const estLastReset = utcToZonedTime(lastResetDate, TIMEZONE);
    
    const currentWeekStart = startOfWeek(estNow, { weekStartsOn: 0 });
    const lastResetWeekStart = startOfWeek(estLastReset, { weekStartsOn: 0 });
    
    if (currentWeekStart > lastResetWeekStart) {
      resetWeeklyData();
      localStorage.setItem('last-weekly-reset', now.toISOString());
    }
  };

  const resetWeeklyData = () => {
    const currentWeek = format(new Date(), 'yyyy-MM-dd');
    const weeklySnapshot = weeklyAgents.map(agent => ({
      ...agent,
      week: currentWeek,
      timestamp: new Date().toISOString()
    }));

    setAllTimeData(prev => [...prev, ...weeklySnapshot]);
    setWeeklyAgents([]);
  };

  const calculatePoints = (calls, meetings, applications) => {
    return (parseInt(calls) || 0) * 1 + 
           (parseInt(meetings) || 0) * 5 + 
           (parseInt(applications) || 0) * 10;
  };

  const calculateStreaks = (agentName) => {
    const agentHistory = allTimeData
      .filter(entry => entry.name === agentName)
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    let streaks = { 30: 0, 60: 0, 90: 0 };
    const now = new Date();

    agentHistory.forEach(entry => {
      const entryDate = new Date(entry.timestamp);
      const daysDiff = differenceInDays(now, entryDate);
      
      if (daysDiff <= 30) streaks[30]++;
      if (daysDiff <= 60) streaks[60]++;
      if (daysDiff <= 90) streaks[90]++;
    });

    return streaks;
  };

  const calculateBonusPoints = (streaks) => {
    let bonus = 0;
    if (streaks[30] >= 4) bonus += 25;
    if (streaks[60] >= 8) bonus += 75;
    if (streaks[90] >= 12) bonus += 150;
    return bonus;
  };

  const updateMonthlyData = (newAgent) => {
    const existingIndex = monthlyAgents.findIndex(agent => agent.name === newAgent.name);
    
    if (existingIndex >= 0) {
      const updatedMonthly = [...monthlyAgents];
      const existing = updatedMonthly[existingIndex];
      
      updatedMonthly[existingIndex] = {
        ...existing,
        calls: existing.calls + newAgent.calls,
        meetings: existing.meetings + newAgent.meetings,
        applications: existing.applications + newAgent.applications,
        points: existing.points + newAgent.points,
        bonusPoints: newAgent.bonusPoints,
        aiBonus: newAgent.aiBonus,
        totalPoints: existing.points + newAgent.points + newAgent.bonusPoints + newAgent.aiBonus,
        lastUpdated: new Date().toISOString(),
        streaks: newAgent.streaks,
        additionalActivities: newAgent.additionalActivities,
        challengesOvercome: newAgent.challengesOvercome,
        progressMade: newAgent.progressMade,
        goalsNextWeek: newAgent.goalsNextWeek,
        aiReasoning: newAgent.aiReasoning
      };
      
      setMonthlyAgents(updatedMonthly);
    } else {
      setMonthlyAgents(prev => [...prev, {
        ...newAgent,
        lastUpdated: new Date().toISOString()
      }]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.name || !formData.teamName) {
      alert('Please fill in name and team name');
      return;
    }

    setIsSubmitting(true);
    setApiStatus({ type: 'info', message: 'Calculating AI bonus points...' });

    try {
      const points = calculatePoints(formData.calls, formData.meetings, formData.applications);
      const streaks = calculateStreaks(formData.name);
      const bonusPoints = calculateBonusPoints(streaks);
      
      const aiResult = await calculateAIBonus(formData);
      
      const newAgent = {
        id: Date.now(),
        name: formData.name,
        teamName: formData.teamName,
        calls: parseInt(formData.calls) || 0,
        meetings: parseInt(formData.meetings) || 0,
        applications: parseInt(formData.applications) || 0,
        points: points,
        bonusPoints: bonusPoints,
        aiBonus: aiResult.bonus,
        aiReasoning: aiResult.reasoning,
        aiBreakdown: aiResult.breakdown,
        totalPoints: points + bonusPoints + aiResult.bonus,
        streaks: streaks,
        additionalActivities: formData.additionalActivities,
        challengesOvercome: formData.challengesOvercome,
        progressMade: formData.progressMade,
        goalsNextWeek: formData.goalsNextWeek,
        submittedAt: new Date().toISOString()
      };

      const existingWeeklyIndex = weeklyAgents.findIndex(agent => agent.name === formData.name);
      
      if (existingWeeklyIndex >= 0) {
        const updatedWeekly = [...weeklyAgents];
        updatedWeekly[existingWeeklyIndex] = newAgent;
        setWeeklyAgents(updatedWeekly);
      } else {
        setWeeklyAgents(prev => [...prev, newAgent]);
      }

      updateMonthlyData(newAgent);

      setFormData({
        name: '',
        teamName: '',
        calls: '',
        meetings: '',
        applications: '',
        additionalActivities: '',
        challengesOvercome: '',
        progressMade: '',
        goalsNextWeek: ''
      });

      setApiStatus({ 
        type: 'success', 
        message: `Submission successful! AI awarded ${aiResult.bonus} bonus points.` 
      });

    } catch (error) {
      console.error('Submission error:', error);
      setApiStatus({ 
        type: 'error', 
        message: `Submission failed: ${error.message}` 
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInputChange = (e) => {
    setFormData(prev => ({
      ...prev,
      [e.target.name]: e.target.value
    }));
  };

  const getNextResetTime = () => {
    const now = new Date();
    const estNow = utcToZonedTime(now, TIMEZONE);
    let nextSunday = new Date(estNow);
    
    if (estNow.getDay() === 0) {
      nextSunday = addDays(estNow, 7);
    } else {
      nextSunday.setDate(estNow.getDate() + (7 - estNow.getDay()));
    }
    
    nextSunday = setHours(setMinutes(setSeconds(nextSunday, 0), 0), 0);
    
    return format(nextSunday, "MMM do");
  };

  const handleMouseEnter = (agentName, event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setTooltipPosition({
      x: rect.left + rect.width / 2,
      y: rect.top - 10
    });
    setHoveredAgent(agentName);
  };

  const handleMouseLeave = () => {
    setHoveredAgent(null);
  };

  const renderActivityDots = (calls, meetings, applications) => {
    const dots = [];
    
    for (let i = 0; i < Math.min(calls, 10); i++) {
      dots.push(React.createElement('div', { key: `call-${i}`, className: 'activity-dot dot-calls' }));
    }
    
    for (let i = 0; i < Math.min(meetings, 5); i++) {
      dots.push(React.createElement('div', { key: `meeting-${i}`, className: 'activity-dot dot-meetings' }));
    }
    
    for (let i = 0; i < Math.min(applications, 3); i++) {
      dots.push(React.createElement('div', { key: `app-${i}`, className: 'activity-dot dot-applications' }));
    }
    
    return React.createElement('div', { className: 'activity-dots' }, ...dots);
  };

  const renderTooltip = (agent) => {
    if (!hoveredAgent || hoveredAgent !== agent.name) return null;

    return React.createElement('div', {
      className: 'tooltip visible',
      style: {
        left: `${tooltipPosition.x}px`,
        top: `${tooltipPosition.y}px`,
        transform: 'translateX(-50%)'
      }
    }, [
      React.createElement('div', { key: 'header', className: 'tooltip-header' }, agent.name),
      React.createElement('div', { key: 'content', className: 'tooltip-content' }, 
        React.createElement('div', { className: 'points-breakdown' }, [
          React.createElement('div', { key: 'base', className: 'breakdown-row' }, [
            React.createElement('span', { key: 'label', className: 'breakdown-label' }, 'Base'),
            React.createElement('span', { key: 'value', className: 'breakdown-value' }, agent.points)
          ]),
          React.createElement('div', { key: 'streak', className: 'breakdown-row' }, [
            React.createElement('span', { key: 'label', className: 'breakdown-label' }, 'Streak'),
            React.createElement('span', { key: 'value', className: 'breakdown-value' }, agent.bonusPoints)
          ]),
          React.createElement('div', { key: 'ai', className: 'breakdown-row' }, [
            React.createElement('span', { key: 'label', className: 'breakdown-label' }, 'AI Bonus'),
            React.createElement('span', { key: 'value', className: 'breakdown-value' }, agent.aiBonus || 0)
          ]),
          React.createElement('div', { key: 'total', className: 'breakdown-row' }, [
            React.createElement('span', { key: 'label', className: 'breakdown-label' }, 'Total'),
            React.createElement('span', { key: 'value', className: 'breakdown-value' }, agent.totalPoints)
          ])
        ])
      )
    ]);
  };

  const renderTable = (agents, showStreaks = false) => {
    const headers = ['Rank', 'Agent', 'Activity', 'Points', 'AI'];
    if (showStreaks) headers.push('Streaks');

    return React.createElement('table', { className: 'table' }, [
      React.createElement('thead', { key: 'thead' },
        React.createElement('tr', {},
          headers.map(header => React.createElement('th', { key: header }, header))
        )
      ),
      React.createElement('tbody', { key: 'tbody' },
        agents.map((agent, index) => 
          React.createElement('tr', { key: agent.id || `${agent.name}-${index}` }, [
            React.createElement('td', { key: 'rank', className: 'rank-cell' },
              React.createElement('div', {
                className: `rank-badge ${
                  index === 0 ? 'rank-1' : 
                  index === 1 ? 'rank-2' : 
                  index === 2 ? 'rank-3' : 'rank-other'
                }`
              }, [
                index + 1,
                index === 0 && React.createElement(Trophy, { key: 'trophy', size: 12, style: { marginLeft: '2px' } })
              ])
            ),
            React.createElement('td', { key: 'agent', className: 'agent-cell' }, [
              React.createElement('div', {
                key: 'name',
                className: 'agent-name',
                onMouseEnter: (e) => handleMouseEnter(agent.name, e),
                onMouseLeave: handleMouseLeave
              }, agent.name),
              React.createElement('div', { key: 'team', className: 'team-name' }, agent.teamName)
            ]),
            React.createElement('td', { key: 'activity' }, renderActivityDots(agent.calls, agent.meetings, agent.applications)),
            React.createElement('td', { key: 'points', className: 'points-cell' },
              React.createElement('div', { className: 'total-points' }, agent.totalPoints)
            ),
            React.createElement('td', { key: 'ai', className: 'ai-bonus-cell' },
              agent.aiBonus > 0 && React.createElement('div', { className: 'ai-bonus-badge' }, [
                React.createElement(Brain, { key: 'icon', size: 10 }),
                agent.aiBonus
              ])
            ),
            showStreaks && React.createElement('td', { key: 'streaks', className: 'streaks-cell' },
              React.createElement('div', { className: 'streak-badges' }, [
                agent.streaks?.['30'] >= 4 && React.createElement('span', { key: '30', className: 'streak-badge streak-30' }, '30D'),
                agent.streaks?.['60'] >= 8 && React.createElement('span', { key: '60', className: 'streak-badge streak-60' }, '60D'),
                agent.streaks?.['90'] >= 12 && React.createElement('span', { key: '90', className: 'streak-badge streak-90' }, '90D')
              ])
            )
          ])
        )
      )
    ]);
  };

  const renderLeaderboards = () => {
    const sortedWeekly = [...weeklyAgents].sort((a, b) => b.totalPoints - a.totalPoints);
    const sortedMonthly = [...monthlyAgents].sort((a, b) => b.totalPoints - a.totalPoints);

    return React.createElement('div', { className: 'boards-grid' }, [
      React.createElement('div', { key: 'weekly', className: 'board' }, [
        React.createElement('div', { key: 'header', className: 'board-header' }, [
          React.createElement('div', { key: 'title', className: 'board-title' }, [
            React.createElement(TrendingUp, { key: 'icon', size: 20 }),
            'Weekly Leaderboard'
          ]),
          React.createElement('div', { key: 'subtitle', className: 'board-subtitle' }, [
            React.createElement(Clock, { key: 'icon', size: 12 }),
            `Resets ${getNextResetTime()}`
          ])
        ]),
        React.createElement('div', { key: 'content', className: 'board-content' },
          sortedWeekly.length > 0 ? renderTable(sortedWeekly) : 
          React.createElement('div', { className: 'empty-state' }, [
            React.createElement('div', { key: 'icon', className: 'empty-icon' }, React.createElement(Trophy, { size: 48 })),
            React.createElement('div', { key: 'text', className: 'empty-text' }, 'No submissions this week yet')
          ])
        )
      ]),
      React.createElement('div', { key: 'monthly', className: 'board' }, [
        React.createElement('div', { key: 'header', className: 'board-header' }, [
          React.createElement('div', { key: 'title', className: 'board-title' }, [
            React.createElement(Calendar, { key: 'icon', size: 20 }),
            'Monthly Leaderboard'
          ]),
          React.createElement('div', { key: 'subtitle', className: 'board-subtitle' }, [
            React.createElement(Award, { key: 'icon', size: 12 }),
            'Continuous'
          ])
        ]),
        React.createElement('div', { key: 'content', className: 'board-content' },
          sortedMonthly.length > 0 ? renderTable(sortedMonthly, true) : 
          React.createElement('div', { className: 'empty-state' }, [
            React.createElement('div', { key: 'icon', className: 'empty-icon' }, React.createElement(Calendar, { size: 48 })),
            React.createElement('div', { key: 'text', className: 'empty-text' }, 'No monthly data available')
          ])
        )
      ]),
      hoveredAgent && weeklyAgents.concat(monthlyAgents).map(agent => 
        agent.name === hoveredAgent ? renderTooltip(agent) : null
      )
    ]);
  };

  const renderForm = () => {
    return React.createElement('div', { className: 'form-section' }, [
      React.createElement('h2', { key: 'title', className: 'form-title' }, 'Submit Weekly Performance'),
      React.createElement('form', { key: 'form', onSubmit: handleSubmit }, [
        React.createElement('div', { key: 'grid', className: 'form-grid' }, [
          React.createElement('div', { key: 'name', className: 'form-group' }, [
            React.createElement('label', { key: 'label', className: 'form-label', htmlFor: 'name' }, 'Agent Name *'),
            React.createElement('input', {
              key: 'input',
              className: 'form-input',
              type: 'text',
              id: 'name',
              name: 'name',
              value: formData.name,
              onChange: handleInputChange,
              required: true,
              disabled: isSubmitting
            })
          ]),
          React.createElement('div', { key: 'team', className: 'form-group' }, [
            React.createElement('label', { key: 'label', className: 'form-label', htmlFor: 'teamName' }, 'Team Name *'),
            React.createElement('input', {
              key: 'input',
              className: 'form-input',
              type: 'text',
              id: 'teamName',
              name: 'teamName',
              value: formData.teamName,
              onChange: handleInputChange,
              required: true,
              disabled: isSubmitting
            })
          ]),
          React.createElement('div', { key: 'calls', className: 'form-group' }, [
            React.createElement('label', { key: 'label', className: 'form-label', htmlFor: 'calls' }, 'Calls'),
            React.createElement('input', {
              key: 'input',
              className: 'form-input',
              type: 'number',
              id: 'calls',
              name: 'calls',
              value: formData.calls,
              onChange: handleInputChange,
              min: '0',
              disabled: isSubmitting
            })
          ]),
          React.createElement('div', { key: 'meetings', className: 'form-group' }, [
            React.createElement('label', { key: 'label', className: 'form-label', htmlFor: 'meetings' }, 'Meetings'),
            React.createElement('input', {
              key: 'input',
              className: 'form-input',
              type: 'number',
              id: 'meetings',
              name: 'meetings',
              value: formData.meetings,
              onChange: handleInputChange,
              min: '0',
              disabled: isSubmitting
            })
          ]),
          React.createElement('div', { key: 'applications', className: 'form-group' }, [
            React.createElement('label', { key: 'label', className: 'form-label', htmlFor: 'applications' }, 'Applications'),
            React.createElement('input', {
              key: 'input',
              className: 'form-input',
              type: 'number',
              id: 'applications',
              name: 'applications',
              value: formData.applications,
              onChange: handleInputChange,
              min: '0',
              disabled: isSubmitting
            })
          ]),
          React.createElement('div', { key: 'activities', className: 'form-group full-width' }, [
            React.createElement('label', { key: 'label', className: 'form-label', htmlFor: 'additionalActivities' }, 'Additional Activities'),
            React.createElement('textarea', {
              key: 'textarea',
              className: 'form-textarea',
              id: 'additionalActivities',
              name: 'additionalActivities',
              value: formData.additionalActivities,
              onChange: handleInputChange,
              placeholder: 'Describe extra activities, networking, training...',
              disabled: isSubmitting
            })
          ]),
          React.createElement('div', { key: 'challenges', className: 'form-group full-width' }, [
            React.createElement('label', { key: 'label', className: 'form-label', htmlFor: 'challengesOvercome' }, 'Challenges Overcome'),
            React.createElement('textarea', {
              key: 'textarea',
              className: 'form-textarea',
              id: 'challengesOvercome',
              name: 'challengesOvercome',
              value: formData.challengesOvercome,
              onChange: handleInputChange,
              placeholder: 'What obstacles did you overcome?',
              disabled: isSubmitting
            })
          ]),
          React.createElement('div', { key: 'progress', className: 'form-group full-width' }, [
            React.createElement('label', { key: 'label', className: 'form-label', htmlFor: 'progressMade' }, 'Business Progress'),
            React.createElement('textarea', {
              key: 'textarea',
              className: 'form-textarea',
              id: 'progressMade',
              name: 'progressMade',
              value: formData.progressMade,
              onChange: handleInputChange,
              placeholder: 'What progress did you make toward your goals?',
              disabled: isSubmitting
            })
          ]),
          React.createElement('div', { key: 'goals', className: 'form-group full-width' }, [
            React.createElement('label', { key: 'label', className: 'form-label', htmlFor: 'goalsNextWeek' }, 'Next Week Goals'),
            React.createElement('textarea', {
              key: 'textarea',
              className: 'form-textarea',
              id: 'goalsNextWeek',
              name: 'goalsNextWeek',
              value: formData.goalsNextWeek,
              onChange: handleInputChange,
              placeholder: 'What are your goals for next week?',
              disabled: isSubmitting
            })
          ])
        ]),
        React.createElement('button', {
          key: 'submit',
          type: 'submit',
          className: `submit-button ${isSubmitting ? 'loading' : ''}`,
          disabled: isSubmitting
        }, [
          isSubmitting && React.createElement('div', { key: 'spinner', className: 'loading-spinner' }),
          isSubmitting ? 'Processing...' : 'Submit Performance'
        ])
      ]),
      apiStatus && React.createElement('div', {
        key: 'status',
        className: `status-message status-${apiStatus.type}`
      }, apiStatus.message)
    ]);
  };

  const totalAgents = weeklyAgents.length;
  const totalPoints = weeklyAgents.reduce((sum, agent) => sum + agent.totalPoints, 0);

  return React.createElement('div', { className: 'app' }, [
    React.createElement('header', { key: 'header', className: 'header' },
      React.createElement('div', { className: 'header-content' }, [
        React.createElement('div', { key: 'top', className: 'header-top' }, [
          React.createElement('div', { key: 'logo', className: 'logo-section' }, [
            React.createElement('div', { key: 'icon', className: 'logo' }, React.createElement(Building2, { size: 24, color: 'white' })),
            React.createElement('div', { key: 'name', className: 'company-name' }, 'Performance Hub')
          ]),
          React.createElement('div', { key: 'stats', className: 'header-stats' }, [
            React.createElement('div', { key: 'agents', className: 'stat-card' }, [
              React.createElement('div', { key: 'number', className: 'stat-number' }, totalAgents),
              React.createElement('div', { key: 'label', className: 'stat-label' }, 'Active Agents')
            ]),
            React.createElement('div', { key: 'points', className: 'stat-card' }, [
              React.createElement('div', { key: 'number', className: 'stat-number' }, totalPoints),
              React.createElement('div', { key: 'label', className: 'stat-label' }, 'Total Points')
            ])
          ])
        ]),
        React.createElement('div', { key: 'main', className: 'header-main' }, [
          React.createElement('h1', { key: 'title', className: 'main-title' }, 'Weekly Leaderboard'),
          React.createElement('p', { key: 'subtitle', className: 'main-subtitle' }, 
            'Track performance, earn streaks, and get AI-powered bonus points for exceptional effort'
          )
        ])
      ])
    ),
    React.createElement('nav', { key: 'nav', className: 'nav-container' },
      React.createElement('div', { className: 'nav-content' },
        React.createElement('div', { className: 'nav-tabs' }, [
          React.createElement('button', {
            key: 'leaderboards',
            className: `nav-tab ${activeTab === 'leaderboards' ? 'active' : ''}`,
            onClick: () => setActiveTab('leaderboards')
          }, [
            React.createElement(Target, { key: 'icon', size: 16 }),
            'Leaderboards'
          ]),
          React.createElement('button', {
            key: 'submit',
            className: `nav-tab ${activeTab === 'submit' ? 'active' : ''}`,
            onClick: () => setActiveTab('submit')
          }, [
            React.createElement(Users, { key: 'icon', size: 16 }),
            'Submit Performance'
          ])
        ])
      )
    ),
    React.createElement('div', { key: 'legend', className: 'legend' },
      React.createElement('div', { className: 'legend-content' }, [
        React.createElement('div', { key: 'section1', className: 'legend-section' }, [
          React.createElement('div', { key: 'calls', className: 'legend-item' }, [
            React.createElement('div', { key: 'dot', className: 'legend-dot dot-calls' }),
            React.createElement('span', { key: 'text' }, 'Calls (1pt)')
          ]),
          React.createElement('div', { key: 'meetings', className: 'legend-item' }, [
            React.createElement('div', { key: 'dot', className: 'legend-dot dot-meetings' }),
            React.createElement('span', { key: 'text' }, 'Meetings (5pts)')
          ]),
          React.createElement('div', { key: 'applications', className: 'legend-item' }, [
            React.createElement('div', { key: 'dot', className: 'legend-dot dot-applications' }),
            React.createElement('span', { key: 'text' }, 'Applications (10pts)')
          ])
        ]),
        React.createElement('div', { key: 'section2', className: 'legend-section' },
          React.createElement('div', { className: 'streak-legend' }, [
            React.createElement('span', { key: 'label' }, 'Streaks:'),
            React.createElement('span', { key: '30', className: 'streak-badge streak-30' }, '30D +25'),
            React.createElement('span', { key: '60', className: 'streak-badge streak-60' }, '60D +75'),
            React.createElement('span', { key: '90', className: 'streak-badge streak-90' }, '90D +150')
          ])
        ),
        React.createElement('div', { key: 'ai', className: 'ai-legend' }, [
          React.createElement(Brain, { key: 'icon', size: 14 }),
          React.createElement('span', { key: 'text' }, 'AI Bonus: 0-50pts')
        ])
      ])
    ),
    React.createElement('main', { key: 'main', className: 'main-content' },
      activeTab === 'leaderboards' ? renderLeaderboards() : renderForm()
    )
  ]);
}

// Initialize the app
const container = document.getElementById('root');
const root = createRoot(container);
root.render(React.createElement(App));
