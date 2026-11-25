import React from 'react';
import { X, AlertCircle, Key, ExternalLink } from 'lucide-react';

const DailyLimitModal = ({ isOpen, onClose, onGoToSettings }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/45 flex items-center justify-center z-[110] p-4 backdrop-blur-sm">
      <div className="bg-white rounded-3xl max-w-md w-full mx-4 shadow-2xl border border-slate-100 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-100">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-amber-50 rounded-xl">
              <AlertCircle className="w-5 h-5 text-amber-600" />
            </div>
            <h2 className="text-xl font-black tracking-tight text-slate-900 uppercase">
              Credits <span className="text-slate-400">needed</span>
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer group"
          >
            <X className="w-5 h-5 text-slate-400 group-hover:text-slate-600" />
          </button>
        </div>

        {/* Content */}
        <div className="p-8">
          <div className="mb-8">
            <div className="flex items-start space-x-4">
              <div className="flex-1">
                <p className="text-slate-600 mb-2 leading-relaxed">
                  You need <span className="font-black text-slate-900">credits</span> to generate this image set.
                </p>
                <p className="text-slate-500 text-sm leading-relaxed">
                  Add a credit pack, or use your own Gemini API key in Settings for unlimited generations.
                </p>
              </div>
            </div>
          </div>

          {/* Options */}
          <div className="space-y-4">
            <button
              onClick={onGoToSettings}
              className="w-full flex items-center justify-center gap-3 bg-slate-900 border border-slate-900 text-white px-6 py-4 rounded-2xl transition-all font-bold text-sm active:scale-[0.98] shadow-lg shadow-slate-900/10"
            >
              <Key className="w-4 h-4" />
              Buy credits or add API key
            </button>
            
            <button
              onClick={onClose}
              className="w-full bg-white border border-slate-200 text-slate-600 px-6 py-3 rounded-2xl transition-all font-bold text-sm hover:bg-slate-50"
            >
              Close
            </button>
          </div>

          {/* Help Text */}
          <div className="mt-8 pt-6 border-t border-slate-50 text-center">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              Need help getting an API key?{' '}
              <a 
                href="https://makersuite.google.com/app/apikey" 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-slate-600 hover:text-slate-900 transition-colors inline-flex items-center"
              >
                Gemini Console
                <ExternalLink className="w-3 h-3 ml-1" />
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DailyLimitModal;
