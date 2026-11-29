import { Suspense } from "react"
import AdminLogin from "@/components/admin/AdminLogin"

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<p className="admin-status">Loading…</p>}>
      <AdminLogin />
    </Suspense>
  )
}
