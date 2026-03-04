import { jest } from '@jest/globals';

// 1. Mock DOMPurify globally since it triggers JSDOM dependency complexities matching ES Modules
jest.mock('isomorphic-dompurify', () => ({
    sanitize: (html: string) => html,
    addHook: jest.fn(),
}));

// 2. Mock Sendgrid
jest.mock('@sendgrid/mail', () => ({
    setApiKey: jest.fn(),
    send: (jest.fn() as any).mockResolvedValue([{ statusCode: 202 }])


}));

// 3. Mock Firebase Admin (Prevent actual auth checks)
jest.mock('firebase-admin', () => {
    const admin = {
        initializeApp: jest.fn(),
        credential: { cert: jest.fn() },
        auth: jest.fn().mockReturnValue({
            // Provide a default mocked token response that the verifyToken middleware looks for
            verifyIdToken: (jest.fn() as any).mockResolvedValue({
                uid: 'test-uid-123',
                email: 'test@lnmiit.ac.in',
                email_verified: true
            })


        })
    };
    return admin;
});

// 4. Clean up DB records / Mock resets after each test
afterEach(() => {
    jest.clearAllMocks();
});
