export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="text-center py-10 px-4">
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mx-auto mb-3 text-neutral-500">
          <Icon className="w-5 h-5" />
        </div>
      )}
      <p className="text-sm font-semibold text-neutral-200">{title}</p>
      {description && <p className="text-xs text-neutral-500 mt-1 max-w-xs mx-auto leading-relaxed">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
