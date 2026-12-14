package com.guilhermejt.transportadora.exception;

// pedido que bate com o que já está gravado (ex.: placa repetida): a API responde 409 com a mensagem para a tela
public class ConflitoException extends RuntimeException {

    public ConflitoException(String mensagem) {
        super(mensagem);
    }
}
