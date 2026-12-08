import './LoadingSpinner.css'

export default function LoadingSpinner({ message = 'Loading...' }: { message?: string }) {
  return (
    <div className="spinner-overlay">
      <div className="spinner-container">
        <div className="spinner" />
        <p className="spinner-message">{message}</p>
      </div>
    </div>
  )
}
