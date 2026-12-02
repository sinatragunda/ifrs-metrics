import {useAuth ,useSession, useUser} from "@clerk/react";
import {useEffect} from "react";
import {bindHttpServiceAuth} from "@/auth/bind-http-auth";
import {httpService} from "@/lib/http-service.ts";
import {showErrorPopup} from "@/lib/status-popup-store.ts";
import {navigate} from "wouter/use-browser-location";


const USERS_API_URL = String(import.meta.env.VITE_USERS_API_URL ?? '');


export function SignUpComplete() {

    const {isLoaded ,isSignedIn ,getToken} = useAuth();
    const {session} = useSession();
    const {user} = useUser();
    const sessionId = session?.id ?? null;

    useEffect(()=>{
        if(!isLoaded || !isSignedIn) return;

        const completeSignUp = async ()=>{
            await bindHttpServiceAuth(getToken, { sessionId });
            if (!httpService.hasAuthToken) {
                showErrorPopup('Could not prepare your auth session. Try signing in again.');
                return;
            }

            const userDetails = {
                auth_user_id : user?.id ,
                firstname : user?.firstName,
                lastname: user?.lastName,
                email : user?.primaryEmailAddress?.emailAddress,
            }

            const success = () => {
                navigate("/workspace");
            }

            const error = () => showErrorPopup('Failed to sign up new users .Try again.');

            httpService.post(USERS_API_URL ,userDetails).then(success ,error);
        };

        void completeSignUp();

    },[isSignedIn ,isLoaded, getToken, user, sessionId]);

    return (
        <div className="grid min-h-screen place-items-center">
            <p>Completing your registration...</p>
        </div>
    );

}