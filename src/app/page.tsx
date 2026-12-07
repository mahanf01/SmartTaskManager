import { redirect } from "next/navigation";

// Der Proxy leitet schon je nach Login auf /tasks oder /login weiter; das hier ist der Rückfall.
export default function Home() {
  redirect("/tasks");
}
