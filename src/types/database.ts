export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          created_at: string | null
          entity_id: string | null
          entity_type: string | null
          id: string
          ip_address: unknown
          new_values: Json | null
          old_values: Json | null
          pharmacy_id: string | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          action: string
          created_at?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          ip_address?: unknown
          new_values?: Json | null
          old_values?: Json | null
          pharmacy_id?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          ip_address?: unknown
          new_values?: Json | null
          old_values?: Json | null
          pharmacy_id?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      chatbot_configs: {
        Row: {
          assistant_name: string
          away_message: string | null
          created_at: string | null
          delay_seconds: number | null
          id: string
          is_active: boolean | null
          max_unknown_before_escalate: number | null
          pharmacy_id: string | null
          transfer_message: string | null
          updated_at: string | null
          welcome_message: string | null
        }
        Insert: {
          assistant_name?: string
          away_message?: string | null
          created_at?: string | null
          delay_seconds?: number | null
          id?: string
          is_active?: boolean | null
          max_unknown_before_escalate?: number | null
          pharmacy_id?: string | null
          transfer_message?: string | null
          updated_at?: string | null
          welcome_message?: string | null
        }
        Update: {
          assistant_name?: string
          away_message?: string | null
          created_at?: string | null
          delay_seconds?: number | null
          id?: string
          is_active?: boolean | null
          max_unknown_before_escalate?: number | null
          pharmacy_id?: string | null
          transfer_message?: string | null
          updated_at?: string | null
          welcome_message?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chatbot_configs_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
        ]
      }
      chatbot_faqs: {
        Row: {
          answer: string
          category: string | null
          created_at: string | null
          display_order: number | null
          id: string
          is_active: boolean | null
          keywords: string[] | null
          pharmacy_id: string | null
          question: string
          updated_at: string | null
        }
        Insert: {
          answer: string
          category?: string | null
          created_at?: string | null
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          keywords?: string[] | null
          pharmacy_id?: string | null
          question: string
          updated_at?: string | null
        }
        Update: {
          answer?: string
          category?: string | null
          created_at?: string | null
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          keywords?: string[] | null
          pharmacy_id?: string | null
          question?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chatbot_faqs_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string | null
          customer_id: string | null
          customer_name: string | null
          id: string
          last_human_interaction_at: string | null
          last_message: string | null
          last_message_at: string | null
          last_whatsapp_jid: string | null
          pharmacy_id: string | null
          phone_number: string
          unread_count: number | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          customer_id?: string | null
          customer_name?: string | null
          id?: string
          last_human_interaction_at?: string | null
          last_message?: string | null
          last_message_at?: string | null
          last_whatsapp_jid?: string | null
          pharmacy_id?: string | null
          phone_number: string
          unread_count?: number | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          customer_id?: string | null
          customer_name?: string | null
          id?: string
          last_human_interaction_at?: string | null
          last_message?: string | null
          last_message_at?: string | null
          last_whatsapp_jid?: string | null
          pharmacy_id?: string | null
          phone_number?: string
          unread_count?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversations_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          bairro: string | null
          cep: string | null
          cidade: string | null
          complemento: string | null
          cpf: string | null
          created_at: string | null
          deleted_at: string | null
          email: string | null
          endereco: string | null
          estado: string | null
          id: string
          nome_completo: string
          numero: string | null
          observacoes: string | null
          pharmacy_id: string | null
          primeira_compra_at: string | null
          tags: string[] | null
          telefone: string | null
          ultima_compra_at: string | null
          updated_at: string | null
          whatsapp: string | null
          whatsapp_opt_in: boolean | null
        }
        Insert: {
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          complemento?: string | null
          cpf?: string | null
          created_at?: string | null
          deleted_at?: string | null
          email?: string | null
          endereco?: string | null
          estado?: string | null
          id?: string
          nome_completo: string
          numero?: string | null
          observacoes?: string | null
          pharmacy_id?: string | null
          primeira_compra_at?: string | null
          tags?: string[] | null
          telefone?: string | null
          ultima_compra_at?: string | null
          updated_at?: string | null
          whatsapp?: string | null
          whatsapp_opt_in?: boolean | null
        }
        Update: {
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          complemento?: string | null
          cpf?: string | null
          created_at?: string | null
          deleted_at?: string | null
          email?: string | null
          endereco?: string | null
          estado?: string | null
          id?: string
          nome_completo?: string
          numero?: string | null
          observacoes?: string | null
          pharmacy_id?: string | null
          primeira_compra_at?: string | null
          tags?: string[] | null
          telefone?: string | null
          ultima_compra_at?: string | null
          updated_at?: string | null
          whatsapp?: string | null
          whatsapp_opt_in?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "customers_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
        ]
      }
      imports: {
        Row: {
          arquivo_original: string | null
          arquivo_url: string | null
          completed_at: string | null
          error_log: Json | null
          id: string
          linhas_erro: number | null
          linhas_sucesso: number | null
          pharmacy_id: string | null
          started_at: string | null
          status: string | null
          tipo: string
          total_linhas: number | null
          user_id: string | null
        }
        Insert: {
          arquivo_original?: string | null
          arquivo_url?: string | null
          completed_at?: string | null
          error_log?: Json | null
          id?: string
          linhas_erro?: number | null
          linhas_sucesso?: number | null
          pharmacy_id?: string | null
          started_at?: string | null
          status?: string | null
          tipo: string
          total_linhas?: number | null
          user_id?: string | null
        }
        Update: {
          arquivo_original?: string | null
          arquivo_url?: string | null
          completed_at?: string | null
          error_log?: Json | null
          id?: string
          linhas_erro?: number | null
          linhas_sucesso?: number | null
          pharmacy_id?: string | null
          started_at?: string | null
          status?: string | null
          tipo?: string
          total_linhas?: number | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "imports_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "imports_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          content: string
          conversation_id: string | null
          created_at: string | null
          direction: string
          id: string
          message_type: string | null
          pharmacy_id: string | null
          read_at: string | null
          sender: string
          sent_at: string | null
          status: string | null
          whatsapp_message_id: string | null
        }
        Insert: {
          content: string
          conversation_id?: string | null
          created_at?: string | null
          direction: string
          id?: string
          message_type?: string | null
          pharmacy_id?: string | null
          read_at?: string | null
          sender: string
          sent_at?: string | null
          status?: string | null
          whatsapp_message_id?: string | null
        }
        Update: {
          content?: string
          conversation_id?: string | null
          created_at?: string | null
          direction?: string
          id?: string
          message_type?: string | null
          pharmacy_id?: string | null
          read_at?: string | null
          sender?: string
          sent_at?: string | null
          status?: string | null
          whatsapp_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string | null
          id: string
          link: string | null
          message: string
          pharmacy_id: string | null
          read: boolean | null
          title: string
          type: string
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          link?: string | null
          message: string
          pharmacy_id?: string | null
          read?: boolean | null
          title: string
          type: string
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          link?: string | null
          message?: string
          pharmacy_id?: string | null
          read?: boolean | null
          title?: string
          type?: string
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          created_at: string | null
          due_date: string
          external_payment_id: string | null
          gateway: string | null
          id: string
          metodo: string | null
          paid_at: string | null
          pharmacy_id: string | null
          status: string | null
          subscription_id: string | null
          updated_at: string | null
          valor: number
        }
        Insert: {
          created_at?: string | null
          due_date: string
          external_payment_id?: string | null
          gateway?: string | null
          id?: string
          metodo?: string | null
          paid_at?: string | null
          pharmacy_id?: string | null
          status?: string | null
          subscription_id?: string | null
          updated_at?: string | null
          valor: number
        }
        Update: {
          created_at?: string | null
          due_date?: string
          external_payment_id?: string | null
          gateway?: string | null
          id?: string
          metodo?: string | null
          paid_at?: string | null
          pharmacy_id?: string | null
          status?: string | null
          subscription_id?: string | null
          updated_at?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "payments_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      pharmacies: {
        Row: {
          bairro: string | null
          cep: string | null
          cidade: string | null
          cnpj: string
          complemento: string | null
          created_at: string | null
          deleted_at: string | null
          email: string
          endereco: string | null
          estado: string | null
          id: string
          mp_subscription_id: string | null
          nome_fantasia: string | null
          numero: string | null
          pix_key: string | null
          pix_qrcode_url: string | null
          razao_social: string
          status: string | null
          subscription_ends_at: string | null
          subscription_plan: string | null
          subscription_starts_at: string | null
          telefone: string | null
          trial_ends_at: string | null
          updated_at: string | null
          whatsapp_connected: boolean | null
          whatsapp_instance_name: string | null
          whatsapp_phone: string | null
          whatsapp_session_data: Json | null
        }
        Insert: {
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          cnpj: string
          complemento?: string | null
          created_at?: string | null
          deleted_at?: string | null
          email: string
          endereco?: string | null
          estado?: string | null
          id?: string
          mp_subscription_id?: string | null
          nome_fantasia?: string | null
          numero?: string | null
          pix_key?: string | null
          pix_qrcode_url?: string | null
          razao_social: string
          status?: string | null
          subscription_ends_at?: string | null
          subscription_plan?: string | null
          subscription_starts_at?: string | null
          telefone?: string | null
          trial_ends_at?: string | null
          updated_at?: string | null
          whatsapp_connected?: boolean | null
          whatsapp_instance_name?: string | null
          whatsapp_phone?: string | null
          whatsapp_session_data?: Json | null
        }
        Update: {
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          cnpj?: string
          complemento?: string | null
          created_at?: string | null
          deleted_at?: string | null
          email?: string
          endereco?: string | null
          estado?: string | null
          id?: string
          mp_subscription_id?: string | null
          nome_fantasia?: string | null
          numero?: string | null
          pix_key?: string | null
          pix_qrcode_url?: string | null
          razao_social?: string
          status?: string | null
          subscription_ends_at?: string | null
          subscription_plan?: string | null
          subscription_starts_at?: string | null
          telefone?: string | null
          trial_ends_at?: string | null
          updated_at?: string | null
          whatsapp_connected?: boolean | null
          whatsapp_instance_name?: string | null
          whatsapp_phone?: string | null
          whatsapp_session_data?: Json | null
        }
        Relationships: []
      }
      products: {
        Row: {
          ativo: boolean | null
          categoria: string | null
          created_at: string | null
          deleted_at: string | null
          descricao: string
          dosagem_ml: number | null
          dosagem_unidade: string | null
          ean: string | null
          id: string
          pharmacy_id: string | null
          preco_custo: number | null
          preco_venda: number | null
          quantidade_comprimidos: number | null
          subcategoria: string | null
          updated_at: string | null
          uso_continuo: boolean | null
        }
        Insert: {
          ativo?: boolean | null
          categoria?: string | null
          created_at?: string | null
          deleted_at?: string | null
          descricao: string
          dosagem_ml?: number | null
          dosagem_unidade?: string | null
          ean?: string | null
          id?: string
          pharmacy_id?: string | null
          preco_custo?: number | null
          preco_venda?: number | null
          quantidade_comprimidos?: number | null
          subcategoria?: string | null
          updated_at?: string | null
          uso_continuo?: boolean | null
        }
        Update: {
          ativo?: boolean | null
          categoria?: string | null
          created_at?: string | null
          deleted_at?: string | null
          descricao?: string
          dosagem_ml?: number | null
          dosagem_unidade?: string | null
          ean?: string | null
          id?: string
          pharmacy_id?: string | null
          preco_custo?: number | null
          preco_venda?: number | null
          quantidade_comprimidos?: number | null
          subcategoria?: string | null
          updated_at?: string | null
          uso_continuo?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "products_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
        ]
      }
      repurchase_patterns: {
        Row: {
          alerta_enviado: boolean | null
          alerta_enviado_at: string | null
          customer_id: string | null
          desvio_padrao_dias: number | null
          dias_medio_entre_compras: number | null
          id: string
          pharmacy_id: string | null
          primeira_compra_at: string
          product_id: string | null
          proxima_compra_prevista_at: string | null
          total_compras: number | null
          ultima_compra_at: string
          updated_at: string | null
          uso_continuo_detectado: boolean | null
        }
        Insert: {
          alerta_enviado?: boolean | null
          alerta_enviado_at?: string | null
          customer_id?: string | null
          desvio_padrao_dias?: number | null
          dias_medio_entre_compras?: number | null
          id?: string
          pharmacy_id?: string | null
          primeira_compra_at: string
          product_id?: string | null
          proxima_compra_prevista_at?: string | null
          total_compras?: number | null
          ultima_compra_at: string
          updated_at?: string | null
          uso_continuo_detectado?: boolean | null
        }
        Update: {
          alerta_enviado?: boolean | null
          alerta_enviado_at?: string | null
          customer_id?: string | null
          desvio_padrao_dias?: number | null
          dias_medio_entre_compras?: number | null
          id?: string
          pharmacy_id?: string | null
          primeira_compra_at?: string
          product_id?: string | null
          proxima_compra_prevista_at?: string | null
          total_compras?: number | null
          ultima_compra_at?: string
          updated_at?: string | null
          uso_continuo_detectado?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "repurchase_patterns_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repurchase_patterns_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repurchase_patterns_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      sale_items: {
        Row: {
          created_at: string | null
          dosagem_ml: number | null
          id: string
          preco_total: number | null
          preco_unitario: number | null
          product_descricao: string
          product_ean: string | null
          product_id: string | null
          quantidade: number
          quantidade_comprimidos: number | null
          sale_id: string | null
        }
        Insert: {
          created_at?: string | null
          dosagem_ml?: number | null
          id?: string
          preco_total?: number | null
          preco_unitario?: number | null
          product_descricao: string
          product_ean?: string | null
          product_id?: string | null
          quantidade?: number
          quantidade_comprimidos?: number | null
          sale_id?: string | null
        }
        Update: {
          created_at?: string | null
          dosagem_ml?: number | null
          id?: string
          preco_total?: number | null
          preco_unitario?: number | null
          product_descricao?: string
          product_ean?: string | null
          product_id?: string | null
          quantidade?: number
          quantidade_comprimidos?: number | null
          sale_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sale_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
        ]
      }
      sales: {
        Row: {
          created_at: string | null
          customer_id: string | null
          data_venda: string
          id: string
          origem: string | null
          pharmacy_id: string | null
          status: string | null
          updated_at: string | null
          valor_total: number | null
        }
        Insert: {
          created_at?: string | null
          customer_id?: string | null
          data_venda?: string
          id?: string
          origem?: string | null
          pharmacy_id?: string | null
          status?: string | null
          updated_at?: string | null
          valor_total?: number | null
        }
        Update: {
          created_at?: string | null
          customer_id?: string | null
          data_venda?: string
          id?: string
          origem?: string | null
          pharmacy_id?: string | null
          status?: string | null
          updated_at?: string | null
          valor_total?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "sales_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduled_reminders: {
        Row: {
          created_at: string | null
          customer_id: string
          error_message: string | null
          id: string
          message_template: string
          message_variables: Json | null
          metadata: Json | null
          pharmacy_id: string
          product_id: string | null
          reminder_type: string
          scheduled_date: string
          scheduled_for: string
          sent_at: string | null
          status: string | null
          updated_at: string | null
          whatsapp_message_id: string | null
        }
        Insert: {
          created_at?: string | null
          customer_id: string
          error_message?: string | null
          id?: string
          message_template: string
          message_variables?: Json | null
          metadata?: Json | null
          pharmacy_id: string
          product_id?: string | null
          reminder_type: string
          scheduled_date: string
          scheduled_for: string
          sent_at?: string | null
          status?: string | null
          updated_at?: string | null
          whatsapp_message_id?: string | null
        }
        Update: {
          created_at?: string | null
          customer_id?: string
          error_message?: string | null
          id?: string
          message_template?: string
          message_variables?: Json | null
          metadata?: Json | null
          pharmacy_id?: string
          product_id?: string | null
          reminder_type?: string
          scheduled_date?: string
          scheduled_for?: string
          sent_at?: string | null
          status?: string | null
          updated_at?: string | null
          whatsapp_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_reminders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_reminders_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_reminders_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          cancelled_at: string | null
          created_at: string | null
          ends_at: string | null
          id: string
          mp_subscription_id: string | null
          pharmacy_id: string | null
          plan: string
          started_at: string
          status: string
          valor: number
        }
        Insert: {
          cancelled_at?: string | null
          created_at?: string | null
          ends_at?: string | null
          id?: string
          mp_subscription_id?: string | null
          pharmacy_id?: string | null
          plan: string
          started_at: string
          status: string
          valor: number
        }
        Update: {
          cancelled_at?: string | null
          created_at?: string | null
          ends_at?: string | null
          id?: string
          mp_subscription_id?: string | null
          pharmacy_id?: string | null
          plan?: string
          started_at?: string
          status?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          created_at: string | null
          email: string
          id: string
          is_active: boolean | null
          last_login_at: string | null
          nome: string
          password_hash: string
          pharmacy_id: string | null
          role: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          email: string
          id?: string
          is_active?: boolean | null
          last_login_at?: string | null
          nome: string
          password_hash: string
          pharmacy_id?: string | null
          role?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string
          id?: string
          is_active?: boolean | null
          last_login_at?: string | null
          nome?: string
          password_hash?: string
          pharmacy_id?: string | null
          role?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "users_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_user_pharmacy_id: { Args: never; Returns: string }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DefaultSchema = Database["public"]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof Database
  }
    ? keyof (Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        Database[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof Database
}
  ? (Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      Database[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof Database
  }
    ? keyof Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof Database
}
  ? Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof Database
  }
    ? keyof Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof Database
}
  ? Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof Database },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof Database
  }
    ? keyof Database[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof Database
}
  ? Database[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof Database },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof Database
  }
    ? keyof Database[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof Database
}
  ? Database[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
