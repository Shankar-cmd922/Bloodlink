const Loader = ({ label = 'Loading...' }) => (
  <div className="flex flex-col items-center justify-center py-12 gap-3" role="status">
    <div className="w-8 h-8 border-4 border-red-200 border-t-red-600 rounded-full animate-spin" />
    <p className="text-sm text-slate-600 font-medium">{label}</p>
  </div>
);

export default Loader;
