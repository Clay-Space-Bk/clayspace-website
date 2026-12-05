import MembershipIntake from '@/components/clayspace/membership/MembershipIntake';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Clay Space — Membership Application",
    description: "Apply for a Clay Space studio membership in Greenpoint. For independent makers at an intermediate or advanced level; we reply within 10 days.",
};

// Full-screen, one question at a time. The intake carries its own logo
// (linking home) in place of the site header.
export default function page() { return <MembershipIntake />; }
