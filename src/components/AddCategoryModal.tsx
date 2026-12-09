import React, { useState } from 'react';
import { X, FolderPlus, Plus, CheckCircle2, Tag, Trash2, Edit3, Check, Lock } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';

interface AddCategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: (categoryId: string) => void;
}

export const AddCategoryModal: React.FC<AddCategoryModalProps> = ({ isOpen, onClose, onCreated }) => {
  const { categories, products, authToken, addCategory, updateCategory, deleteCategory, setIsStaffModalOpen } = useApp();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!isOpen) return null;

  const previewSlug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!name.trim()) {
      setErrorMsg('Category name is required');
      return;
    }

    setSubmitting(true);
    const result = await addCategory({
      name: name.trim(),
      description: description.trim()
    });
    setSubmitting(false);

    if (!result.success) {
      setErrorMsg(result.error || 'Failed to create category');
      return;
    }

    const createdName = result.category?.name || name.trim();
    setSuccessMsg(`Category "${createdName}" is now live on the store!`);
    setName('');
    setDescription('');

    if (onCreated && result.category) {
      onCreated(result.category.id);
    }
  };

  const handleSaveEdit = async (categoryId: string) => {
    if (!editName.trim()) {
      setErrorMsg('Category name cannot be empty');
      return;
    }
    setErrorMsg('');
    setSavingEdit(true);
    const res = await updateCategory(categoryId, {
      name: editName.trim(),
      description: editDesc.trim()
    });
    setSavingEdit(false);

    if (!res.success) {
      setErrorMsg(res.error || 'Failed to update category');
      return;
    }
    setSuccessMsg(`Category updated to "${editName.trim()}"!`);
    setEditingId(null);
  };

  const handleDelete = async (categoryId: string) => {
    setErrorMsg('');
    setDeletingId(categoryId);
    const res = await deleteCategory(categoryId);
    setDeletingId(null);
    if (!res.success) {
      setErrorMsg(res.error || 'Failed to delete category');
    } else {
      setSuccessMsg('Empty category removed.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-8">
        {/* Header */}
        <div className="bg-slate-900 p-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-600/20 border border-orange-500/40 text-orange-400 flex items-center justify-center">
              <FolderPlus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold">Add & Edit Store Categories</h2>
              <p className="text-xs text-slate-300">Create, rename, or remove storefront categories</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-xs">
          {!authToken && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Sign in with your Admin Gmail to create or edit categories.</span>
              </div>
              <button
                type="button"
                onClick={() => setIsStaffModalOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-[#FF5000] text-white font-bold text-[11px] shrink-0 cursor-pointer"
              >
                Gmail Sign In
              </button>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{successMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => setSuccessMsg('')}
                className="text-emerald-700 hover:text-emerald-900 font-bold cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-medium">
              {errorMsg}
            </div>
          )}

          {/* Create Category Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-slate-700 font-bold mb-1">
                Category Name <span className="text-orange-600">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Solar & Power Backup, Cleaning & Laundry..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500 font-medium text-slate-900"
              />
              {previewSlug && (
                <div className="mt-1 text-[11px] text-slate-400 font-mono">
                  Category ID: cat-{previewSlug}
                </div>
              )}
            </div>

            <div>
              <label className="block text-slate-700 font-bold mb-1">
                Description <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief summary of products in this category..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500 text-slate-900"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={submitting || !authToken}
                className="px-5 py-2.5 rounded-xl bg-[#FF5000] hover:bg-[#E04700] text-white font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                <span>{submitting ? 'Saving...' : 'Save Category'}</span>
              </button>
            </div>
          </form>

          {/* Existing Categories Directory */}
          <div className="pt-4 border-t border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-slate-800 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-orange-600" />
                <span>Existing Categories ({categories.length})</span>
              </h3>
              <span className="text-[11px] text-slate-400">Click pencil to rename</span>
            </div>

            <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
              {categories.map((c) => {
                const count = products.filter((p) => p.category_id === c.id).length;
                const isEditing = editingId === c.id;

                if (isEditing) {
                  return (
                    <div
                      key={c.id}
                      className="p-3 rounded-xl bg-orange-50 border border-orange-300 space-y-2"
                    >
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-orange-300 bg-white font-bold text-slate-900"
                        placeholder="Category name"
                      />
                      <input
                        type="text"
                        value={editDesc}
                        onChange={(e) => setEditDesc(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700"
                        placeholder="Category description"
                      />
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-600 font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={savingEdit}
                          onClick={() => handleSaveEdit(c.id)}
                          className="px-3 py-1 rounded-lg bg-[#FF5000] text-white font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{savingEdit ? 'Saving...' : 'Save'}</span>
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={c.id}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-800 truncate">{c.name}</div>
                      {c.description && (
                        <div className="text-[11px] text-slate-500 truncate">{c.description}</div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 ml-2">
                      <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] font-mono font-semibold text-slate-600">
                        {count} {count === 1 ? 'item' : 'items'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(c.id);
                          setEditName(c.name);
                          setEditDesc(c.description || '');
                        }}
                        className="p-1 rounded-lg text-slate-500 hover:bg-slate-200 hover:text-slate-900 transition-colors cursor-pointer"
                        title="Edit category"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      {count === 0 && (
                        <button
                          type="button"
                          onClick={() => handleDelete(c.id)}
                          disabled={deletingId === c.id}
                          className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer"
                          title="Delete empty category"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
