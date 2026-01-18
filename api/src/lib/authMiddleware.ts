// middleware/auth.ts
import { adminAuth } from './firebase';

export const authDerive = async ({ headers, status }: any) => {
    const authHeader = headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return status(401, { error: 'No authorization token provided' });
    }
    
    const token = authHeader.split('Bearer ')[1];
    
    try {
        const decodedToken = await adminAuth.verifyIdToken(token);
        
        return {
            user: {
                uid: decodedToken.uid,
                email: decodedToken.email,
                firebaseId: decodedToken.uid
            }
        };
    } catch (err: any) {
        return status(401, { error: 'Invalid or expired token', details: err.message });
    }
};