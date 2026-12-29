import "./globals.css";

export const metadata = {
  title: "Ledger",
  description: "A personal monthly budget with fast transaction entry and automatic category matching."
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
