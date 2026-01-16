/**
 * ===========================================
 * BOOKING APP - MAIN APPLICATION LOGIC
 * ===========================================
 * 
 * Handles:
 * - Slot fetching from Cal.com via API
 * - Step-based booking flow
 * - Razorpay payment integration
 * - State management
 */

// ===========================================
// CONFIGURATION
// ===========================================

const CONFIG = {
    // API endpoints (Vercel serverless functions)
    API_BASE: '/api',

    // Razorpay public key (safe to expose)
    // This will be fetched from backend in production
    RAZORPAY_KEY_ID: '', // Will be set from backend

    // Booking amount in paise (₹2,999 = 299900 paise)
    AMOUNT: 299900,
    AMOUNT_DISPLAY: '₹2,999',

    // Currency
    CURRENCY: 'INR',

    // Call duration
    DURATION_MINUTES: 45,

    // Number of days to show in date picker
    DAYS_TO_SHOW: 7,

    // Demo mode (for testing without backend)
    DEMO_MODE: true
};

// ===========================================
// STATE MANAGEMENT
// ===========================================

const state = {
    currentStep: 1,
    selectedDate: null,
    selectedTime: null,
    selectedSlotISO: null,
    availableSlots: {},
    weekOffset: 0,

    // User details
    userName: '',
    userEmail: '',
    userPhone: '',
    userMessage: '',

    // Payment
    orderId: null,
    paymentId: null,

    // Booking
    bookingId: null,
    meetingLink: null
};

// ===========================================
// DOM ELEMENTS
// ===========================================

const elements = {
    // Sections
    hero: document.getElementById('hero'),
    bookingFlow: document.getElementById('booking-flow'),

    // Steps
    steps: {
        1: document.getElementById('step-1'),
        2: document.getElementById('step-2'),
        3: document.getElementById('step-3'),
        4: document.getElementById('step-4')
    },

    // Progress indicators
    progressSteps: document.querySelectorAll('.progress-steps .step'),

    // Date & Time
    datesContainer: document.getElementById('dates-container'),
    timeSlotsContainer: document.getElementById('time-slots'),
    prevWeekBtn: document.getElementById('prev-week'),
    nextWeekBtn: document.getElementById('next-week'),

    // Buttons
    startBookingBtn: document.getElementById('start-booking-btn'),
    backToHeroBtn: document.getElementById('back-to-hero'),
    toStep2Btn: document.getElementById('to-step-2'),
    backToStep1Btn: document.getElementById('back-to-step-1'),
    toStep3Btn: document.getElementById('to-step-3'),
    backToStep2Btn: document.getElementById('back-to-step-2'),
    payNowBtn: document.getElementById('pay-now-btn'),

    // Form
    userDetailsForm: document.getElementById('user-details-form'),
    userNameInput: document.getElementById('user-name'),
    userEmailInput: document.getElementById('user-email'),
    userPhoneInput: document.getElementById('user-phone'),
    userMessageInput: document.getElementById('user-message'),

    // Display elements
    selectedSlotDisplay: document.getElementById('selected-slot-display'),
    paymentSlotDisplay: document.getElementById('payment-slot-display'),
    paymentNameDisplay: document.getElementById('payment-name-display'),
    paymentEmailDisplay: document.getElementById('payment-email-display'),
    confirmSlotDisplay: document.getElementById('confirm-slot-display'),
    confirmEmailDisplay: document.getElementById('confirm-email-display'),
    meetingLinkEl: document.getElementById('meeting-link'),

    // Modal
    errorModal: document.getElementById('error-modal'),
    errorMessage: document.getElementById('error-message'),
    closeErrorModalBtn: document.getElementById('close-error-modal')
};

// ===========================================
// INITIALIZATION
// ===========================================

document.addEventListener('DOMContentLoaded', () => {
    initLenis();
    initAnimations();
    bindEvents();

    console.log('📅 Booking App Initialized');
});

/**
 * Initialize Lenis smooth scrolling
 */
function initLenis() {
    if (typeof Lenis !== 'undefined') {
        const lenis = new Lenis({
            duration: 1.2,
            easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
            direction: 'vertical',
            smooth: true
        });

        function raf(time) {
            lenis.raf(time);
            requestAnimationFrame(raf);
        }
        requestAnimationFrame(raf);
    }
}

/**
 * Initialize GSAP animations
 */
function initAnimations() {
    if (typeof gsap !== 'undefined') {
        // Reveal animations for hero elements
        gsap.to('.reveal', {
            y: 0,
            opacity: 1,
            duration: 0.8,
            stagger: 0.15,
            ease: 'power3.out',
            delay: 0.3
        });
    }
}

/**
 * Bind all event listeners
 */
function bindEvents() {
    // Start booking flow
    elements.startBookingBtn?.addEventListener('click', startBookingFlow);

    // Navigation between steps
    elements.backToHeroBtn?.addEventListener('click', backToHero);
    elements.toStep2Btn?.addEventListener('click', goToStep2);
    elements.backToStep1Btn?.addEventListener('click', () => goToStep(1));
    elements.toStep3Btn?.addEventListener('click', goToStep3);
    elements.backToStep2Btn?.addEventListener('click', () => goToStep(2));

    // Payment
    elements.payNowBtn?.addEventListener('click', initiatePayment);

    // Date navigation
    elements.prevWeekBtn?.addEventListener('click', () => navigateWeek(-1));
    elements.nextWeekBtn?.addEventListener('click', () => navigateWeek(1));

    // Error modal
    elements.closeErrorModalBtn?.addEventListener('click', closeErrorModal);
}

// ===========================================
// BOOKING FLOW
// ===========================================

/**
 * Start the booking flow
 */
function startBookingFlow() {
    elements.hero.classList.add('hidden');
    elements.bookingFlow.classList.remove('hidden');

    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Load initial dates
    renderDates();

    // Fetch available slots
    fetchAvailableSlots();
}

/**
 * Go back to hero section
 */
function backToHero() {
    elements.bookingFlow.classList.add('hidden');
    elements.hero.classList.remove('hidden');

    // Reset state
    resetBookingState();

    window.scrollTo({ top: 0, behavior: 'smooth' });
}

/**
 * Navigate to a specific step
 */
function goToStep(stepNumber) {
    // Validate step transition
    if (stepNumber < 1 || stepNumber > 4) return;

    // Hide all steps
    Object.values(elements.steps).forEach(step => {
        step.classList.remove('active');
    });

    // Show target step
    elements.steps[stepNumber].classList.add('active');

    // Update progress indicators
    elements.progressSteps.forEach((step, index) => {
        const stepNum = index + 1;
        step.classList.remove('active', 'completed');

        if (stepNum < stepNumber) {
            step.classList.add('completed');
        } else if (stepNum === stepNumber) {
            step.classList.add('active');
        }
    });

    state.currentStep = stepNumber;

    // Scroll to top of booking flow
    elements.bookingFlow.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/**
 * Go to step 2 (user details)
 */
function goToStep2() {
    if (!state.selectedDate || !state.selectedTime) {
        showError('Please select a date and time slot.');
        return;
    }

    // Update display
    const displayText = formatSlotDisplay(state.selectedDate, state.selectedTime);
    elements.selectedSlotDisplay.textContent = displayText;

    goToStep(2);
}

/**
 * Go to step 3 (payment)
 */
function goToStep3() {
    // Validate form
    const form = elements.userDetailsForm;
    if (!form.checkValidity()) {
        form.reportValidity();
        return;
    }

    // Store user details
    state.userName = elements.userNameInput.value.trim();
    state.userEmail = elements.userEmailInput.value.trim();
    state.userPhone = elements.userPhoneInput.value.trim();
    state.userMessage = elements.userMessageInput.value.trim();

    // Update payment summary display
    const displayText = formatSlotDisplay(state.selectedDate, state.selectedTime);
    elements.paymentSlotDisplay.textContent = displayText;
    elements.paymentNameDisplay.textContent = state.userName;
    elements.paymentEmailDisplay.textContent = state.userEmail;

    goToStep(3);
}

/**
 * Reset booking state
 */
function resetBookingState() {
    state.currentStep = 1;
    state.selectedDate = null;
    state.selectedTime = null;
    state.selectedSlotISO = null;
    state.weekOffset = 0;
    state.userName = '';
    state.userEmail = '';
    state.userPhone = '';
    state.userMessage = '';
    state.orderId = null;
    state.paymentId = null;
    state.bookingId = null;
    state.meetingLink = null;

    // Reset form
    elements.userDetailsForm?.reset();

    // Reset button states
    if (elements.toStep2Btn) {
        elements.toStep2Btn.disabled = true;
        elements.toStep2Btn.classList.add('disabled');
    }

    // Reset to step 1
    goToStep(1);
}

// ===========================================
// DATE & TIME SELECTION
// ===========================================

/**
 * Render date cards
 */
function renderDates() {
    const container = elements.datesContainer;
    container.innerHTML = '';

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Start from today + weekOffset weeks
    const startDate = new Date(today);
    startDate.setDate(startDate.getDate() + (state.weekOffset * 7));

    // Don't allow going to past weeks
    if (startDate < today) {
        startDate.setTime(today.getTime());
    }

    for (let i = 0; i < CONFIG.DAYS_TO_SHOW; i++) {
        const date = new Date(startDate);
        date.setDate(date.getDate() + i);

        const dateCard = createDateCard(date);
        container.appendChild(dateCard);

        // Auto-select first available date if none selected
        if (!state.selectedDate && i === 0) {
            selectDate(date);
        }
    }

    // Update nav buttons
    elements.prevWeekBtn.disabled = state.weekOffset <= 0;
    elements.prevWeekBtn.style.opacity = state.weekOffset <= 0 ? '0.5' : '1';
}

/**
 * Create a date card element
 */
function createDateCard(date) {
    const card = document.createElement('div');
    card.className = 'date-card';

    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    card.innerHTML = `
        <div class="date-day">${dayNames[date.getDay()]}</div>
        <div class="date-num">${date.getDate()}</div>
        <div class="date-month">${monthNames[date.getMonth()]}</div>
    `;

    const dateKey = formatDateKey(date);
    card.dataset.date = dateKey;

    // Check if selected
    if (state.selectedDate === dateKey) {
        card.classList.add('selected');
    }

    card.addEventListener('click', () => selectDate(date));

    return card;
}

/**
 * Select a date
 */
function selectDate(date) {
    const dateKey = formatDateKey(date);
    state.selectedDate = dateKey;
    state.selectedTime = null;
    state.selectedSlotISO = null;

    // Update UI
    document.querySelectorAll('.date-card').forEach(card => {
        card.classList.toggle('selected', card.dataset.date === dateKey);
    });

    // Render time slots for selected date
    renderTimeSlots(dateKey);

    // Disable continue button until time is selected
    updateContinueButton();
}

/**
 * Navigate weeks
 */
function navigateWeek(direction) {
    state.weekOffset += direction;
    if (state.weekOffset < 0) state.weekOffset = 0;

    renderDates();

    // Re-render time slots if date still selected
    if (state.selectedDate) {
        renderTimeSlots(state.selectedDate);
    }
}

/**
 * Render time slots for a date
 */
function renderTimeSlots(dateKey) {
    const container = elements.timeSlotsContainer;

    // Show loading
    container.innerHTML = `
        <div class="slots-loading">
            <div class="loader"></div>
            <p>Loading available slots...</p>
        </div>
    `;

    // Get slots for this date
    const slots = state.availableSlots[dateKey] || [];

    // Simulate loading delay for demo
    setTimeout(() => {
        if (slots.length === 0) {
            // In demo mode, generate mock slots
            if (CONFIG.DEMO_MODE) {
                const mockSlots = generateMockSlots(dateKey);
                state.availableSlots[dateKey] = mockSlots;
                renderTimeSlotsUI(mockSlots);
            } else {
                container.innerHTML = `
                    <div class="no-slots-message">
                        <p>No available slots for this date.</p>
                        <p>Please select another date.</p>
                    </div>
                `;
            }
        } else {
            renderTimeSlotsUI(slots);
        }
    }, 500);
}

/**
 * Render time slots UI
 */
function renderTimeSlotsUI(slots) {
    const container = elements.timeSlotsContainer;
    container.innerHTML = '';

    if (slots.length === 0) {
        container.innerHTML = `
            <div class="no-slots-message">
                <p>No available slots for this date.</p>
                <p>Please select another date.</p>
            </div>
        `;
        return;
    }

    slots.forEach(slot => {
        const slotEl = document.createElement('div');
        slotEl.className = 'time-slot';
        slotEl.textContent = slot.display;
        slotEl.dataset.time = slot.time;
        slotEl.dataset.iso = slot.iso;

        if (state.selectedTime === slot.time) {
            slotEl.classList.add('selected');
        }

        slotEl.addEventListener('click', () => selectTimeSlot(slot));
        container.appendChild(slotEl);
    });
}

/**
 * Select a time slot
 */
function selectTimeSlot(slot) {
    state.selectedTime = slot.time;
    state.selectedSlotISO = slot.iso;

    // Update UI
    document.querySelectorAll('.time-slot').forEach(el => {
        el.classList.toggle('selected', el.dataset.time === slot.time);
    });

    updateContinueButton();
}

/**
 * Update continue button state
 */
function updateContinueButton() {
    const hasSelection = state.selectedDate && state.selectedTime;

    if (elements.toStep2Btn) {
        elements.toStep2Btn.disabled = !hasSelection;
        elements.toStep2Btn.classList.toggle('disabled', !hasSelection);
    }
}

// ===========================================
// API CALLS
// ===========================================

/**
 * Fetch available slots from Cal.com API
 */
async function fetchAvailableSlots() {
    if (CONFIG.DEMO_MODE) {
        console.log('📅 Demo mode: Using mock slots');
        return;
    }

    try {
        const today = new Date();
        const endDate = new Date(today);
        endDate.setDate(endDate.getDate() + 30); // Fetch 30 days

        const response = await fetch(`${CONFIG.API_BASE}/slots?startDate=${formatDateKey(today)}&endDate=${formatDateKey(endDate)}`);

        if (!response.ok) {
            throw new Error('Failed to fetch slots');
        }

        const data = await response.json();

        // Process and store slots
        if (data.slots) {
            data.slots.forEach(daySlots => {
                state.availableSlots[daySlots.date] = daySlots.times.map(time => ({
                    time: time,
                    display: formatTimeDisplay(time),
                    iso: `${daySlots.date}T${time}`
                }));
            });
        }

        // Re-render current date slots
        if (state.selectedDate) {
            renderTimeSlots(state.selectedDate);
        }

    } catch (error) {
        console.error('Error fetching slots:', error);
        showError('Unable to load available slots. Please refresh and try again.');
    }
}

/**
 * Create Razorpay order
 */
async function createOrder() {
    if (CONFIG.DEMO_MODE) {
        // Return mock order for demo
        return {
            orderId: 'order_demo_' + Date.now(),
            amount: CONFIG.AMOUNT,
            currency: CONFIG.CURRENCY,
            keyId: 'rzp_test_demo'
        };
    }

    try {
        const response = await fetch(`${CONFIG.API_BASE}/create-order`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                amount: CONFIG.AMOUNT,
                name: state.userName,
                email: state.userEmail,
                phone: state.userPhone,
                slot: state.selectedSlotISO
            })
        });

        if (!response.ok) {
            throw new Error('Failed to create order');
        }

        return await response.json();

    } catch (error) {
        console.error('Error creating order:', error);
        throw error;
    }
}

/**
 * Verify payment and create booking
 */
async function verifyPaymentAndBook(paymentData) {
    if (CONFIG.DEMO_MODE) {
        // Simulate successful booking for demo
        return {
            success: true,
            bookingId: 'booking_demo_' + Date.now(),
            meetingLink: 'https://cal.com/demo-meeting'
        };
    }

    try {
        const response = await fetch(`${CONFIG.API_BASE}/verify-payment`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                razorpay_order_id: paymentData.razorpay_order_id,
                razorpay_payment_id: paymentData.razorpay_payment_id,
                razorpay_signature: paymentData.razorpay_signature,
                bookingDetails: {
                    startTime: state.selectedSlotISO,
                    name: state.userName,
                    email: state.userEmail,
                    phone: state.userPhone,
                    notes: state.userMessage
                }
            })
        });

        if (!response.ok) {
            throw new Error('Payment verification failed');
        }

        return await response.json();

    } catch (error) {
        console.error('Error verifying payment:', error);
        throw error;
    }
}

// ===========================================
// PAYMENT
// ===========================================

/**
 * Initiate Razorpay payment
 */
async function initiatePayment() {
    try {
        // Show loading state
        elements.payNowBtn.disabled = true;
        elements.payNowBtn.innerHTML = '<div class="loader" style="width:20px;height:20px;border-width:2px;"></div>';

        if (CONFIG.DEMO_MODE) {
            // Simulate payment for demo
            await simulateDemoPayment();
            return;
        }

        // Create order
        const orderData = await createOrder();
        state.orderId = orderData.orderId;

        // Configure Razorpay
        const options = {
            key: orderData.keyId,
            amount: orderData.amount,
            currency: orderData.currency,
            name: 'Shubham Chandravanshi',
            description: '1:1 Strategy Call - 45 mins',
            order_id: orderData.orderId,
            prefill: {
                name: state.userName,
                email: state.userEmail,
                contact: state.userPhone
            },
            theme: {
                color: '#8a2be2'
            },
            handler: async function (response) {
                await handlePaymentSuccess(response);
            },
            modal: {
                ondismiss: function () {
                    resetPayButton();
                }
            }
        };

        // Open Razorpay checkout
        const razorpay = new Razorpay(options);
        razorpay.on('payment.failed', handlePaymentFailure);
        razorpay.open();

    } catch (error) {
        console.error('Payment initiation error:', error);
        showError('Unable to initiate payment. Please try again.');
        resetPayButton();
    }
}

/**
 * Simulate demo payment flow
 */
async function simulateDemoPayment() {
    // Simulate processing time
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Simulate successful payment
    const mockBooking = {
        success: true,
        bookingId: 'booking_demo_' + Date.now(),
        meetingLink: 'https://cal.com/shubham/strategy-call'
    };

    state.bookingId = mockBooking.bookingId;
    state.meetingLink = mockBooking.meetingLink;

    showConfirmation();
}

/**
 * Handle successful payment
 */
async function handlePaymentSuccess(response) {
    try {
        // Verify payment and create booking
        const result = await verifyPaymentAndBook(response);

        if (result.success) {
            state.paymentId = response.razorpay_payment_id;
            state.bookingId = result.bookingId;
            state.meetingLink = result.meetingLink;

            showConfirmation();
        } else {
            throw new Error('Booking creation failed');
        }

    } catch (error) {
        console.error('Post-payment error:', error);
        showError('Payment successful, but booking failed. Please contact support.');
        resetPayButton();
    }
}

/**
 * Handle payment failure
 */
function handlePaymentFailure(response) {
    console.error('Payment failed:', response.error);
    showError(`Payment failed: ${response.error.description}`);
    resetPayButton();
}

/**
 * Reset pay button state
 */
function resetPayButton() {
    elements.payNowBtn.disabled = false;
    elements.payNowBtn.innerHTML = '<i class="fas fa-lock"></i><span>Pay ' + CONFIG.AMOUNT_DISPLAY + '</span>';
}

/**
 * Show confirmation screen
 */
function showConfirmation() {
    // Update confirmation details
    const displayText = formatSlotDisplay(state.selectedDate, state.selectedTime);
    elements.confirmSlotDisplay.textContent = displayText;
    elements.confirmEmailDisplay.textContent = state.userEmail;

    if (state.meetingLink) {
        elements.meetingLinkEl.href = state.meetingLink;
        elements.meetingLinkEl.textContent = 'Join Meeting';
    }

    goToStep(4);
}

// ===========================================
// UTILITY FUNCTIONS
// ===========================================

/**
 * Format date as YYYY-MM-DD
 */
function formatDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

/**
 * Format time for display (24h to 12h)
 */
function formatTimeDisplay(time24) {
    const [hours, minutes] = time24.split(':');
    const hour = parseInt(hours, 10);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const hour12 = hour % 12 || 12;
    return `${hour12}:${minutes} ${ampm}`;
}

/**
 * Format slot for display
 */
function formatSlotDisplay(dateKey, time) {
    const date = new Date(dateKey);
    const options = { weekday: 'long', month: 'short', day: 'numeric' };
    const dateStr = date.toLocaleDateString('en-US', options);
    const timeStr = formatTimeDisplay(time);
    return `${dateStr} at ${timeStr}`;
}

/**
 * Generate mock slots for demo mode
 */
function generateMockSlots(dateKey) {
    const slots = [];
    const times = ['09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00'];

    // Randomly make some slots unavailable
    times.forEach(time => {
        if (Math.random() > 0.3) { // 70% available
            slots.push({
                time: time,
                display: formatTimeDisplay(time),
                iso: `${dateKey}T${time}:00`
            });
        }
    });

    return slots;
}

/**
 * Show error modal
 */
function showError(message) {
    elements.errorMessage.textContent = message;
    elements.errorModal.classList.remove('hidden');
}

/**
 * Close error modal
 */
function closeErrorModal() {
    elements.errorModal.classList.add('hidden');
}

// ===========================================
// EXPORT FOR TESTING
// ===========================================

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        state,
        CONFIG,
        formatDateKey,
        formatTimeDisplay,
        formatSlotDisplay,
        generateMockSlots
    };
}
