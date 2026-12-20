import Link from "next/link";

export default function NotFound() {
  return (
    <main className="site-error-page">
      <div className="site-error-card">
        <p className="site-error-code">404</p>
        <h1 className="site-error-title">页面不存在</h1>
        <p className="site-error-desc">你要找的页面可能已被移动、删除，或者链接有误。</p>
        <Link href="/" className="site-error-link">
          返回首页
        </Link>
      </div>
    </main>
  );
}
