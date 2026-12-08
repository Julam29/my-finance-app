import { useState, useEffect } from 'react'

export interface NavSection {
  id: string
  label: string
}

export default function SectionNav({ sections }: { sections: NavSection[] }) {
  const [activeId, setActiveId] = useState<string>(sections[0]?.id ?? '')

  const sectionKeys = sections.map((s) => s.id).join(',')

  useEffect(() => {
    if (sections.length === 0) return
    setActiveId((prev) =>
      sections.some((s) => s.id === prev) ? prev : sections[0].id
    )

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((entry) => entry.isIntersecting)
        if (visible) {
          setActiveId(visible.target.id)
        }
      },
      {
        rootMargin: '-15% 0px -70% 0px',
        threshold: 0,
      }
    )

    sections.forEach(({ id }) => {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    })

    return () => observer.disconnect()
  }, [sectionKeys])

  if (sections.length === 0) return null

  const handleJump = (id: string) => {
    const el = document.getElementById(id)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      setActiveId(id)
    }
  }

  return (
    <aside className="sectionNav" aria-label="Page sections">
      <p className="sectionNavTitle">On This Page</p>
      <nav className="sectionNavList">
        {sections.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => handleJump(s.id)}
            className={`sectionNavLink ${activeId === s.id ? 'active' : ''}`}
          >
            {s.label}
          </button>
        ))}
      </nav>
    </aside>
  )
}