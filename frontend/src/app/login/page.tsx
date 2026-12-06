import { redirect } from 'next/navigation';

export default function OldLoginRedirect() {
  redirect('/pelanggan/login');
}
