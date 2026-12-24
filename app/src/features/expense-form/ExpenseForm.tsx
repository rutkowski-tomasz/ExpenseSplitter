import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Calculator, DollarSign } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select';
import { useCreateExpenseMutation, useUpdateExpenseMutation } from './expense-form-api';
import { useGetSettlementQuery } from '~/features/settlement-details/settlement-details-api';
import { type GetSettlementResponse } from '~/features/settlement-details/settlement-details-models';
import { useGetExpenseAndSettlementQuery } from '~/features/expense-details/expense-details-api';
import { type ExpenseDetailsResponse } from '~/features/expense-details/expense-details-models';
import { expenseFormSchema, type ExpenseFormData } from './expense-form-models';
import { getExistingExpenseValues, getNewExpenseValues, getTotalAmount, splitEqually, toRequestAllocations } from './expense-form-values';
import { parseExpensePrefill } from './expense-prefill';
import { getErrorMessage } from '~/lib/api-error';
import { formQueryOptions } from '~/lib/form-query';
import { formatCurrency } from '~/lib/format';
import { toast } from '~/hooks/use-toast';
import { Helmet } from 'react-helmet';
import { ParticipantName } from '../participant-name/ParticipantName';
import { Loading } from '../loading/Loading';
import { Error } from '../error/Error';

export function ExpenseForm() {
  const { settlementId = '', expenseId = '' } = useParams<{ settlementId: string; expenseId: string }>();
  const isEditMode = !!expenseId;

  const settlementQuery = useGetSettlementQuery(settlementId, formQueryOptions);
  const expenseQuery = useGetExpenseAndSettlementQuery(expenseId, settlementId, formQueryOptions);

  if (!settlementQuery.isFetchedAfterMount || (isEditMode && !expenseQuery.isFetchedAfterMount))
    return <Loading />;

  if (!settlementQuery.isSuccess || (isEditMode && !expenseQuery.isSuccess))
    return <Error />;

  return (
    <ExpenseFormFields
      key={expenseId}
      settlement={settlementQuery.data}
      expense={expenseQuery.data}
    />
  );
}

interface ExpenseFormFieldsProps {
  settlement: GetSettlementResponse;
  expense?: ExpenseDetailsResponse;
}

function ExpenseFormFields({ settlement, expense }: ExpenseFormFieldsProps) {
  const settlementId = settlement.id;
  const navigate = useNavigate();
  const { search } = useLocation();
  const isEditMode = !!expense;

  const createMutation = useCreateExpenseMutation();
  const updateMutation = useUpdateExpenseMutation();

  const form = useForm<ExpenseFormData>({
    resolver: zodResolver(expenseFormSchema),
    defaultValues: expense
      ? getExistingExpenseValues(settlement, expense)
      : getNewExpenseValues(settlement, parseExpensePrefill(search)),
  });

  const allocations = form.watch('allocations');
  const totalAmount = getTotalAmount(allocations);
  const allocationErrors = form.formState.errors.allocations;
  const totalAmountError = allocationErrors?.root?.message ?? allocationErrors?.message;

  const handleSplitEquallyClick = () => {
    form.setValue('allocations', splitEqually(allocations), { shouldValidate: form.formState.isSubmitted });
  };

  const onSubmit = (data: ExpenseFormData) => {
    if (expense) {
      const payload = {
        expenseId: expense.id,
        settlementId,
        body: {
          title: data.name,
          paymentDate: data.paymentDate,
          payingParticipantId: data.payingParticipantId,
          allocations: toRequestAllocations(data.allocations),
        },
      };
      
      updateMutation.mutate(payload, {
        onSuccess: () => {
          toast({
            title: "Expense updated",
            description: "The expense has been successfully updated.",
          });
          navigate(`/settlements/${settlementId}`);
        },
        onError: (error) => {
          toast({
            title: "Update failed",
            description: getErrorMessage(error, "Failed to update expense."),
            variant: "destructive",
          });
        },
      });
    } else {
      const payload = {
        body: {
          name: data.name,
          paymentDate: data.paymentDate,
          settlementId,
          payingParticipantId: data.payingParticipantId,
          allocations: toRequestAllocations(data.allocations),
        },
      };
      
      createMutation.mutate(payload, {
        onSuccess: () => {
          toast({
            title: "Expense created",
            description: "The expense has been successfully created.",
          });
          navigate(`/settlements/${settlementId}`);
        },
        onError: (error) => {
          toast({
            title: "Creation failed",
            description: getErrorMessage(error, "Failed to create expense."),
            variant: "destructive",
          });
        },
      });
    }
  };

  const isSubmitting = createMutation.isPending || updateMutation.isPending;
  const submitError = createMutation.error ?? updateMutation.error;

  return (
    <div className="min-h-screen bg-gradient-hero">
      <Helmet>
        <title>{isEditMode ? 'Edit Expense' : 'Add Expense'}</title>
      </Helmet>
      <div className="bg-white border-b border-border p-4">
        <div className="flex items-center gap-3">
          <Button 
            variant="ghost" 
            size="icon"
            aria-label="Back to settlement"
            onClick={() => navigate(`/settlements/${settlementId}`)}
            className="shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-xl font-bold text-foreground">
              {isEditMode ? 'Edit Expense' : 'Add Expense'}
            </h1>
            <p className="text-sm text-muted-foreground">
              {isEditMode ? 'Update expense details' : 'Add a new expense to split'}
            </p>
          </div>
        </div>
      </div>
      
      <form onSubmit={form.handleSubmit(onSubmit)} className="p-4 space-y-6">
        <Card className="shadow-card border-0">
          <CardHeader>
            <CardTitle>Expense Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Expense Name</Label>
              <Input
                id="name"
                type="text"
                placeholder="e.g., Restaurant dinner, Gas, Hotel"
                {...form.register('name')}
                className="h-12 rounded-xl"
                disabled={isSubmitting}
              />
              {form.formState.errors.name && (
                <div className="text-destructive text-sm mt-1">
                  {form.formState.errors.name.message}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="paymentDate">Payment Date</Label>
              <Input
                id="paymentDate"
                type="date"
                {...form.register('paymentDate')}
                className="h-12 rounded-xl"
                disabled={isSubmitting}
              />
              {form.formState.errors.paymentDate && (
                <div className="text-destructive text-sm mt-1">
                  {form.formState.errors.paymentDate.message}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="payingParticipant">Who Paid</Label>
              <Select
                value={form.watch('payingParticipantId')}
                onValueChange={(value) => form.setValue('payingParticipantId', value)}
                disabled={isSubmitting}
              >
                <SelectTrigger id="payingParticipant" className="h-12 rounded-xl">
                  <SelectValue placeholder="Select who paid" />
                </SelectTrigger>
                <SelectContent>
                  {settlement.participants.map((participant) => (
                    <SelectItem key={participant.id} value={participant.id}>
                      <ParticipantName
                        name={participant.nickname}
                        isClaimed={participant.id === settlement.claimedParticipantId}
                      />
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {form.formState.errors.payingParticipantId && (
                <div className="text-destructive text-sm mt-1">
                  {form.formState.errors.payingParticipantId.message}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
        
        <Card className="shadow-card border-0">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Split Details</CardTitle>
              <div className="flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-muted-foreground" />
                <span className="text-lg font-semibold">
                  {formatCurrency(totalAmount)}
                </span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={handleSplitEquallyClick}
                className="flex-1 h-12"
                disabled={isSubmitting || totalAmount === 0}
              >
                <Calculator className="mr-2 w-4 h-4" />
                Split Equally
              </Button>
            </div>

            <div className="space-y-3">
              {allocations.map(({ participantId }, index) => {
                const participant = settlement.participants.find(p => p.id === participantId);
                const inputId = `allocation-${participantId}`;
                const error = allocationErrors?.[index]?.value;
                return (
                  <div key={participantId}>
                    <div className="flex items-center gap-3">
                      <div className="flex-1">
                        <Label htmlFor={inputId} className="text-sm font-medium">
                          <ParticipantName
                            name={participant?.nickname ?? 'Unknown'}
                            isClaimed={participantId === settlement.claimedParticipantId}
                          />
                        </Label>
                      </div>
                      <div className="w-32">
                        <Input
                          id={inputId}
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="0.00"
                          {...form.register(`allocations.${index}.value`, { deps: 'allocations' })}
                          className="h-10 text-right"
                          disabled={isSubmitting}
                        />
                      </div>
                    </div>
                    {error && (
                      <div className="text-destructive text-sm mt-1 text-right">
                        {error.message}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {totalAmountError && (
              <div className="text-destructive text-sm mt-1">
                {totalAmountError}
              </div>
            )}
          </CardContent>
        </Card>
        
        <Button 
          type="submit"
          disabled={isSubmitting}
          className="w-full h-14"
        >
          {isSubmitting 
            ? (isEditMode ? 'Updating...' : 'Creating...') 
            : (isEditMode ? 'Update Expense' : 'Create Expense')
          }
        </Button>
        
        {submitError && (
          <div className="text-destructive text-center mt-2 text-sm">
            {getErrorMessage(submitError)}
          </div>
        )}
      </form>
    </div>
  );
}
