/**
 * Shared TypeScript type definitions for the booking system
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';

// ===========================================
// CAL.COM TYPES
// ===========================================

export interface CalSlot {
    time: string;
}

export interface CalAvailability {
    slots?: Record<string, CalSlot[]>;
    busy?: Array<{
        start: string;
        end: string;
    }>;
    dateRanges?: Array<{
        start: string;
        end: string;
    }>;
}

export interface CalBookingPayload {
    eventTypeId: number;
    start: string;
    responses: {
        name: string;
        email: string;
        phone: string;
        notes: string;
        location: {
            optionValue: string;
            value: string;
        };
    };
    metadata: Record<string, string>;
    timeZone: string;
    language: string;
}

export interface CalBookingResponse {
    id: number;
    uid: string;
    title: string;
    startTime: string;
    endTime: string;
    meetingUrl?: string;
    metadata?: {
        videoCallUrl?: string;
    };
    references?: Array<{
        type: string;
        meetingUrl?: string;
    }>;
}

export interface CalWebhookPayload {
    triggerEvent: 'BOOKING_CREATED' | 'BOOKING_RESCHEDULED' | 'BOOKING_CANCELLED' | 'BOOKING_CONFIRMED';
    payload: {
        id: number;
        uid: string;
        title: string;
        startTime: string;
        endTime: string;
        attendees?: Array<{ email: string }>;
        metadata?: Record<string, string>;
        cancellationReason?: string;
        rescheduleUid?: string;
    };
}

// ===========================================
// RAZORPAY TYPES
// ===========================================

export interface RazorpayOrderOptions {
    amount: number;
    currency: string;
    receipt: string;
    notes: Record<string, string>;
}

export interface RazorpayOrder {
    id: string;
    amount: number;
    currency: string;
    receipt: string;
    status: string;
}

export interface RazorpayPaymentEntity {
    id: string;
    order_id: string;
    amount: number;
    currency: string;
    method: string;
    email: string;
    contact: string;
    error_code?: string;
    error_description?: string;
    error_reason?: string;
    notes: {
        customer_name?: string;
        customer_email?: string;
        customer_phone?: string;
        booking_slot?: string;
        booking_created?: string;
        created_at?: string;
    };
}

export interface RazorpayRefundEntity {
    id: string;
    payment_id: string;
    amount: number;
    currency: string;
    status: string;
    notes?: {
        reason?: string;
    };
}

export interface RazorpayWebhookPayload {
    event: string;
    payload: {
        payment?: { entity: RazorpayPaymentEntity };
        order?: { entity: RazorpayOrder };
        refund?: { entity: RazorpayRefundEntity };
    };
}

// ===========================================
// API REQUEST/RESPONSE TYPES
// ===========================================

export interface SlotsQueryParams {
    startDate?: string;
    endDate?: string;
}

export interface TransformedSlot {
    date: string;
    times: string[];
}

export interface SlotsResponse {
    success: boolean;
    slots: TransformedSlot[];
}

export interface CreateOrderRequest {
    amount: number;
    name: string;
    email: string;
    phone?: string;
    slot: string;
}

export interface CreateOrderResponse {
    success: boolean;
    orderId: string;
    amount: number;
    currency: string;
    keyId: string;
    receipt: string;
}

export interface BookingDetails {
    startTime: string;
    name: string;
    email: string;
    phone?: string;
    notes?: string;
}

export interface VerifyPaymentRequest {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
    bookingDetails: BookingDetails;
}

export interface VerifyPaymentResponse {
    success: boolean;
    bookingId: number;
    meetingLink: string | null;
    startTime: string;
    endTime: string;
    paymentId: string;
}

export interface CreateBookingRequest {
    startTime: string;
    name: string;
    email: string;
    phone?: string;
    notes?: string;
    paymentId?: string;
}

export interface CreateBookingResponse {
    success: boolean;
    bookingId: number;
    uid: string;
    meetingLink: string | null;
    startTime: string;
    endTime: string;
    title: string;
    description?: string;
}

export interface ErrorResponse {
    error: string;
    message?: string;
}

// ===========================================
// VERCEL TYPES
// ===========================================

export type ApiHandler = (req: VercelRequest, res: VercelResponse) => Promise<void>;
