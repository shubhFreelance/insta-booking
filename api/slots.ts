/**
 * /api/slots.ts
 * ===========================================
 * Fetches available time slots from Cal.com API
 * 
 * GET /api/slots?startDate=2024-01-20&endDate=2024-01-27
 * 
 * Returns: { slots: [{ date: 'YYYY-MM-DD', times: ['09:00', '10:00', ...] }] }
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import type { CalAvailability, TransformedSlot, SlotsResponse, ErrorResponse } from './types';

// Cal.com API configuration
const CAL_API_BASE = 'https://api.cal.com/v1';

export default async function handler(
    req: VercelRequest,
    res: VercelResponse<SlotsResponse | ErrorResponse>
): Promise<void> {
    // Set CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    // Handle preflight
    if (req.method === 'OPTIONS') {
        res.status(200).end();
        return;
    }

    // Only allow GET
    if (req.method !== 'GET') {
        res.status(405).json({ error: 'Method not allowed' });
        return;
    }

    try {
        const { startDate, endDate } = req.query as { startDate?: string; endDate?: string };

        // Validate dates
        if (!startDate || !endDate) {
            res.status(400).json({
                error: 'Missing required parameters: startDate, endDate'
            });
            return;
        }

        // Get environment variables
        const calApiKey = process.env.CAL_API_KEY;
        const eventTypeId = process.env.CAL_EVENT_TYPE_ID;

        if (!calApiKey || !eventTypeId) {
            console.error('Missing Cal.com configuration');
            res.status(500).json({ error: 'Server configuration error' });
            return;
        }

        // Fetch availability from Cal.com
        const availabilityUrl = `${CAL_API_BASE}/availability?apiKey=${calApiKey}&eventTypeId=${eventTypeId}&startTime=${startDate}T00:00:00Z&endTime=${endDate}T23:59:59Z`;

        const calResponse = await fetch(availabilityUrl, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json'
            }
        });

        if (!calResponse.ok) {
            const errorData = await calResponse.text();
            console.error('Cal.com API error:', errorData);
            throw new Error('Failed to fetch availability from Cal.com');
        }

        const availabilityData: CalAvailability = await calResponse.json();

        // Transform Cal.com response to our format
        const slots = transformCalAvailability(availabilityData);

        res.status(200).json({
            success: true,
            slots
        });

    } catch (error) {
        const err = error as Error;
        console.error('Error fetching slots:', err);
        res.status(500).json({
            error: 'Failed to fetch available slots',
            message: err.message
        });
    }
}

/**
 * Transform Cal.com availability response to our format
 * Cal.com returns: { busy: [...], dateRanges: [...] }
 * We need: { slots: [{ date: 'YYYY-MM-DD', times: ['09:00', '10:00'] }] }
 */
function transformCalAvailability(calData: CalAvailability): TransformedSlot[] {
    const slots: TransformedSlot[] = [];

    // Cal.com v1 API returns availability differently
    // This handles the slots/busy format
    if (calData.slots) {
        // New format with explicit slots
        Object.entries(calData.slots).forEach(([date, timeSlots]) => {
            const times = timeSlots.map(slot => {
                const time = new Date(slot.time);
                return time.toTimeString().slice(0, 5);
            });

            if (times.length > 0) {
                slots.push({ date, times });
            }
        });
    } else if (calData.busy) {
        // Need to calculate available slots from busy times
        // This is a simplified approach - production would need more logic
        const busyTimes = calData.busy || [];

        // Generate available slots based on working hours
        // Default: 9 AM - 6 PM
        const workingHours = ['09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00'];

        // Group by date
        const dateMap: Record<string, string[]> = {};

        // For each date in range, check which times are not busy
        calData.dateRanges?.forEach(range => {
            const date = range.start.split('T')[0];
            if (!dateMap[date]) {
                dateMap[date] = [...workingHours];
            }
        });

        // Remove busy times
        busyTimes.forEach(busy => {
            const date = busy.start.split('T')[0];
            const busyStartTime = busy.start.split('T')[1].slice(0, 5);

            if (dateMap[date]) {
                dateMap[date] = dateMap[date].filter(time => time !== busyStartTime);
            }
        });

        // Convert to array format
        Object.entries(dateMap).forEach(([date, times]) => {
            if (times.length > 0) {
                slots.push({ date, times });
            }
        });
    }

    // Sort by date
    slots.sort((a, b) => a.date.localeCompare(b.date));

    return slots;
}
