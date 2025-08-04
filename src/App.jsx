import React, { useState, useEffect } from 'react';
import { Trophy, Calendar, Users, TrendingUp, Clock, Award, Target, Phone, Video, FileText, Brain, Building2, BarChart3 } from 'lucide-react';
import { format, startOfWeek, endOfWeek, isAfter, parseISO, differenceInDays, addDays, setHours, setMinutes, setSeconds } from 'date-fns';
import { zonedTimeToUtc, utcToZonedTime } from 'date-fns-tz';
import { calculateAIBo