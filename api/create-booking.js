/**
 * /api/create-booking.js
 * ===========================================
 * Creates a booking directly via Cal.com API
 * (Standalone endpoint - used if booking is created separately from payment)
 * 
 * POST /api/create-booking
 * Body: { eventTypeId, startTime, name, email, phone, notes }
 * 
 * Returns: { success, bookingId, meetingLink, startTime, endTime }
 */

// Cal.com API configuration
const CAL_API_BASE = 'https://api.cal.com/v1';

export default async function handler(req, res) {
    // Set CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    // Handle preflight
    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    // Only allow POST
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const { startTime, name, email, phone, notes, paymentId } = req.body;

        // Validate required fields
        if (!startTime || !name || !email) {
            return res.status(400).json({
                error: 'Missing required fields: startTime, name, email'
            });
        }

        // Get environment variables
        const calApiKey = process.env.CAL_API_KEY;
        const eventTypeId = process.env.CAL_EVENT_TYPE_ID;

        if (!calApiKey || !eventTypeId) {
            console.error('Missing Cal.com configuration');
            return res.status(500).json({ error: 'Server configuration error' });
        }

        // Build booking payload for Cal.com
        const bookingPayload = {
            eventTypeId: parseInt(eventTypeId),
            start: startTime,
            responses: {
                name: name,
                email: email,
                phone: phone || '',
                notes: notes || '',
                location: {
                    optionValue: '',
                    value: 'integrations:google:meet'
                }
            },
            metadata: {
                razorpay_payment_id: paymentId || 'manual_booking',
                source: 'booking_api'
            },
            timeZone: 'Asia/Kolkata',
            language: 'en'
        };

        // Create booking via Cal.com API
        const bookingUrl = `${CAL_API_BASE}/bookings?apiKey=${calApiKey}`;

        const response = await fetch(bookingUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(bookingPayload)
        });

        if (!response.ok) {
            const errorData = await response.text();
            console.error('Cal.com API error:', errorData);

            // Handle specific error cases
            if (response.status === 409) {
                return res.status(409).json({
                    error: 'Time slot is no longer available',
                    message: 'Please select a different time slot'
                });
            }

            throw new Error(`Cal.com booking failed: ${response.status}`);
        }

        const booking = await response.json();

        console.log('✅ Booking created:', booking.id);

        return res.status(200).json({
            success: true,
            bookingId: booking.id,
            uid: booking.uid,
            meetingLink: booking.meetingUrl || getMeetingLink(booking),
            startTime: booking.startTime,
            endTime: booking.endTime,
            title: booking.title,
            description: booking.description
        });

    } catch (error) {
        console.error('Error creating booking:', error);
        return res.status(500).json({
            error: 'Failed to create booking',
            message: error.message
        });
    }
}

/**
 * Extract meeting link from booking response
 */
function getMeetingLink(booking) {
    // Check various possible locations for meeting link
    if (booking.metadata?.videoCallUrl) {
        return booking.metadata.videoCallUrl;
    }

    if (booking.references && booking.references.length > 0) {
        const meetingRef = booking.references.find(ref => ref.type === 'google_meet' || ref.type === 'zoom');
        if (meetingRef?.meetingUrl) {
            return meetingRef.meetingUrl;
        }
    }

    // Fallback to Cal.com booking page
    if (booking.uid) {
        return `https://cal.com/booking/${booking.uid}`;
    }

    return null;
}
