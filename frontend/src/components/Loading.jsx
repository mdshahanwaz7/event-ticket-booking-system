export default function Loading({ text = "Loading..." }) {
    return (
        <div className="flex min-h-64 flex-col items-center justify-center gap-4">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-violet-100 border-t-violet-600" />
            <p className="text-sm font-medium text-slate-500">
                {text}
            </p>
        </div>
    );
}