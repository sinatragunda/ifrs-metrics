import { publishableKeyFromHost } from '@clerk/react/internal';
import { shadcn } from '@clerk/themes';
import { isPublishableKey } from '@/auth/session';

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');
const configuredClerkKey = String(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY ?? '');
const clerkEnabled = isPublishableKey(configuredClerkKey);

const clerkPubKey = clerkEnabled
    ? publishableKeyFromHost(window.location.hostname, configuredClerkKey)
    : '';

const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

const clerkAppearance = {
    theme: shadcn,
    cssLayerName: 'clerk',
    options: {
        logoPlacement: 'inside' as const,
        logoLinkUrl: basePath || '/',
        logoImageUrl: `${window.location.origin}${basePath}/favicon.ico`,
    },
    variables: {
        colorPrimary: '#147b69',
        colorForeground: '#142a3d',
        colorMutedForeground: '#64748b',
        colorDanger: '#b42318',
        colorBackground: '#fffdfa',
        colorInput: '#fffdfa',
        colorInputForeground: '#142a3d',
        colorNeutral: '#142a3d',
        fontFamily: 'DM Sans, sans-serif',
        borderRadius: '6px',
        spacingUnit: '0.7rem',
        fontSize: '0.875rem',
    },
    elements: {
        rootBox: 'w-full flex justify-center',
        cardBox: 'bg-[#fffdfa] rounded-xl w-[520px] max-w-full overflow-hidden',
        card: '!shadow-none !border-0 !bg-transparent !rounded-none !p-5 !gap-4',
        footer: '!shadow-none !border-0 !bg-transparent !rounded-none !mt-0',
        header: '!gap-1 !mb-0',
        headerTitle: 'text-[#142a3d] !text-lg font-bold',
        headerSubtitle: 'text-[#64748b] !text-xs !mt-0.5',
        socialButtonsBlockButtonText: 'text-[#142a3d] font-semibold',
        formFieldLabel: 'text-[#142a3d] !text-xs font-semibold',
        formField: '!mb-0',
        form: '!gap-2.5',
        footerActionLink: 'text-[#147b69] font-semibold',
        footerActionText: 'text-[#64748b] !text-xs',
        dividerText: 'text-[#64748b] !text-xs',
        identityPreviewEditButton: 'text-[#147b69]',
        formFieldSuccessText: 'text-[#147b69]',
        alertText: 'text-[#142a3d]',
        logoBox: 'justify-center !mb-1',
        logoImage: 'h-7 w-7',
        socialButtons: '!gap-2',
        socialButtonsBlockButton: 'border-[#d6d2c8] bg-white !h-9 !min-h-0',
        formButtonPrimary: 'bg-[#147b69] hover:bg-[#0f6556] !h-9 !min-h-0',
        formFieldInput: 'border-[#d6d2c8] bg-white text-[#142a3d] !h-9 !min-h-0 !py-0',
        footerAction: 'bg-transparent !mt-2',
        dividerLine: 'bg-[#e4e0d7]',
        dividerRow: '!my-1',
        alert: 'border-[#e4e0d7] bg-[#fffdfa]',
        otpCodeFieldInput: 'border-[#d6d2c8] text-[#142a3d]',
        formFieldRow: 'text-[#142a3d]',
        main: 'text-[#142a3d] !gap-3',
    },
};

export { basePath, clerkEnabled, clerkPubKey, clerkProxyUrl, clerkAppearance };