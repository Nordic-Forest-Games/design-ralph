import styles from './page.module.css'

export default function Home() {
  return (
    <section className={styles.empty} aria-labelledby="home-title">
      <h1 id="home-title" className={styles.title}>
        Nothing here yet
      </h1>
      <p className={styles.body}>The first feature you design replaces this page.</p>
    </section>
  )
}
